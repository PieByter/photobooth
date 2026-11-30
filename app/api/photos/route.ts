import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import sharp from "sharp";

import {
  getEventBySlug,
  getGalleryPhotosBefore,
  getGalleryPhotosSince,
} from "@/lib/events";
import { isLayoutId, isThemeId } from "@/lib/themes";
import {
  getServiceClient,
  isSupabaseConfigured,
  publicPhotoUrl,
  PHOTO_BUCKET,
} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_POLL_LIMIT = 60;
const DEFAULT_POLL_LIMIT = 24;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Galeri belum dikonfigurasi. Hubungi host acara." },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const eventSlug = (searchParams.get("eventSlug") ?? "").trim();
  const after = searchParams.get("after")?.trim() || null;
  const before = searchParams.get("before")?.trim() || null;
  const beforeId = searchParams.get("beforeId")?.trim() || null;
  const parsedLimit = Number.parseInt(searchParams.get("limit") ?? "", 10);
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(parsedLimit, 1), MAX_POLL_LIMIT)
    : DEFAULT_POLL_LIMIT;

  if (!eventSlug) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 400 });
  }
  if (after && before) {
    return NextResponse.json(
      { error: "Gunakan 'after' atau 'before', bukan keduanya." },
      { status: 400 },
    );
  }
  if (after && Number.isNaN(Date.parse(after))) {
    return NextResponse.json({ error: "Cursor foto tidak valid." }, { status: 400 });
  }
  if (
    before &&
    (!beforeId || !UUID_PATTERN.test(beforeId) || Number.isNaN(Date.parse(before)))
  ) {
    return NextResponse.json({ error: "Cursor foto tidak valid." }, { status: 400 });
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  if (before && beforeId) {
    const page = await getGalleryPhotosBefore(
      event.id,
      before,
      beforeId,
      limit,
    );
    return NextResponse.json(
      { photos: page.photos, hasMore: page.hasMore },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const photos = await getGalleryPhotosSince(event.id, after, limit);
  return NextResponse.json(
    { photos, hasMore: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Galeri belum dikonfigurasi. Hubungi host acara." },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Format upload tidak valid." }, { status: 400 });
  }

  const file = formData.get("file");
  const eventSlug = String(formData.get("eventSlug") ?? "").trim();
  const themeValue = String(formData.get("theme") ?? "");
  const layoutValue = String(formData.get("layout") ?? "");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File foto tidak ditemukan." }, { status: 400 });
  }
  if (!eventSlug) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 400 });
  }
  if (!isThemeId(themeValue) || !isLayoutId(layoutValue)) {
    return NextResponse.json({ error: "Tema atau layout tidak valid." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Ukuran foto terlalu besar. Maksimal 8 MB." },
      { status: 413 },
    );
  }

  const extension = ALLOWED_TYPES[file.type];
  if (!extension) {
    return NextResponse.json(
      { error: "Format foto harus JPG, PNG, atau WebP." },
      { status: 415 },
    );
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  const buffer = await file.arrayBuffer();
  const assetId = crypto.randomUUID();
  const path = `${event.id}/${assetId}.${extension}`;
  const thumbPathCandidate = `${event.id}/thumbs/${assetId}.webp`;

  let thumbBuffer: Buffer | null = null;
  try {
    thumbBuffer = await sharp(Buffer.from(buffer))
      .rotate()
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch (error) {
    console.error(
      "generate thumbnail",
      error instanceof Error ? error.message : error,
    );
  }

  const { error: uploadError } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(path, buffer, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });

  if (uploadError) {
    console.error("upload photo", uploadError.message);
    return NextResponse.json(
      {
        error:
          "Gagal mengunggah foto. Pastikan bucket 'photobooth' sudah dibuat di Supabase.",
      },
      { status: 500 },
    );
  }

  let thumbPath: string | null = null;
  if (thumbBuffer) {
    const { error: thumbError } = await client.storage
      .from(PHOTO_BUCKET)
      .upload(thumbPathCandidate, thumbBuffer, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: false,
      });
    if (thumbError) {
      console.error("upload thumbnail", thumbError.message);
    } else {
      thumbPath = thumbPathCandidate;
    }
  }

  const { data: photoRow, error: insertError } = await client
    .from("photos")
    .insert({
      event_id: event.id,
      path,
      thumb_path: thumbPath,
      theme: themeValue,
      layout: layoutValue,
    })
    .select("*")
    .single();

  if (insertError || !photoRow) {
    console.error("insert photo", insertError?.message);
    await client.storage
      .from(PHOTO_BUCKET)
      .remove(thumbPath ? [path, thumbPath] : [path]);
    return NextResponse.json(
      { error: "Gagal menyimpan data foto." },
      { status: 500 },
    );
  }

  revalidatePath(`/e/${event.slug}/gallery`);

  return NextResponse.json(
    {
      photo: {
        id: photoRow.id,
        url: publicPhotoUrl(path),
        thumbUrl: thumbPath ? publicPhotoUrl(thumbPath) : null,
      },
    },
    { status: 201 },
  );
}

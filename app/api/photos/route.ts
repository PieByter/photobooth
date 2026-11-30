import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

import { getEventBySlug, getGalleryPhotosSince } from "@/lib/events";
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
  const parsedLimit = Number.parseInt(searchParams.get("limit") ?? "", 10);
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(parsedLimit, 1), MAX_POLL_LIMIT)
    : DEFAULT_POLL_LIMIT;

  if (!eventSlug) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 400 });
  }
  if (after && Number.isNaN(Date.parse(after))) {
    return NextResponse.json({ error: "Cursor foto tidak valid." }, { status: 400 });
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  const photos = await getGalleryPhotosSince(event.id, after, limit);
  return NextResponse.json(
    { photos },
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
  const path = `${event.id}/${crypto.randomUUID()}.${extension}`;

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

  const { data: photoRow, error: insertError } = await client
    .from("photos")
    .insert({
      event_id: event.id,
      path,
      theme: themeValue,
      layout: layoutValue,
    })
    .select("*")
    .single();

  if (insertError || !photoRow) {
    console.error("insert photo", insertError?.message);
    await client.storage.from(PHOTO_BUCKET).remove([path]);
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
      },
    },
    { status: 201 },
  );
}

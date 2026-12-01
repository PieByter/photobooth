import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import sharp from "sharp";

import {
  getEventBySlug,
  getGalleryPhotosByIds,
  getGalleryPhotosBefore,
  getGalleryPhotosSince,
  getModerationPhotos,
  getModerationPhotosByIds,
  getPhotoRecord,
} from "@/lib/events";
import { isHostRequest } from "@/lib/host-auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isLayoutId, isThemeId } from "@/lib/themes";
import {
  getServiceClient,
  isSupabaseConfigured,
  PHOTO_BUCKET,
  signedPhotoUrls,
} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Keep the full multipart body under Vercel's ~4.5 MB request limit.
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_POLL_LIMIT = 60;
const DEFAULT_POLL_LIMIT = 24;
const MAX_REFRESH_IDS = 80;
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
  const refresh = searchParams.get("refresh") === "1";
  const photoIds = (searchParams.get("photoIds") ?? "")
    .split(",")
    .map((photoId) => photoId.trim())
    .filter(Boolean);
  const moderate = searchParams.get("moderate") === "1";
  const rawLimit = searchParams.get("limit") ?? "";
  if (rawLimit && !/^\d+$/.test(rawLimit)) {
    return NextResponse.json({ error: "Limit foto tidak valid." }, { status: 400 });
  }
  const parsedLimit = Number.parseInt(rawLimit, 10);
  const limit = Number.isFinite(parsedLimit)
    ? Math.min(Math.max(parsedLimit, 1), MAX_POLL_LIMIT)
    : DEFAULT_POLL_LIMIT;

  if (!eventSlug) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 400 });
  }
  if ((after && before) || (refresh && (after || before))) {
    return NextResponse.json(
      { error: "Kombinasi cursor foto tidak valid." },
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
  if (refresh && (photoIds.length === 0 || photoIds.length > MAX_REFRESH_IDS ||
    photoIds.some((photoId) => !UUID_PATTERN.test(photoId)))) {
    return NextResponse.json({ error: "Daftar foto untuk diperbarui tidak valid." }, { status: 400 });
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  if (moderate) {
    const hostReadRate = await consumeRateLimit(
      request,
      `host-moderation-read:${event.id}`,
      60,
      60,
    );
    if (!hostReadRate.ok) {
      return NextResponse.json(
        { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
        { status: 503 },
      );
    }
    if (!hostReadRate.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan mode host." },
        { status: 429, headers: { "Retry-After": String(hostReadRate.retryAfter) } },
      );
    }
    if (!isHostRequest(request)) {
      return NextResponse.json(
        { error: "Passcode host salah." },
        { status: 401 },
      );
    }
    if (refresh) {
      const rate = await consumeRateLimit(
        request,
        `photo-url-refresh:${event.id}`,
        300,
        60,
      );
      if (!rate.ok) {
        return NextResponse.json(
          { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
          { status: 503 },
        );
      }
      if (!rate.allowed) {
        return NextResponse.json(
          { error: "Terlalu banyak permintaan link foto." },
          { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
        );
      }
      const photos = await getModerationPhotosByIds(event.id, photoIds);
      return NextResponse.json(
        { photos, hasMore: false },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const page = await getModerationPhotos(event.id, limit, before, beforeId);
    return NextResponse.json(
      { photos: page.photos, hasMore: page.hasMore },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (refresh) {
    const rate = await consumeRateLimit(
      request,
      `photo-url-refresh:${event.id}`,
      300,
      60,
    );
    if (!rate.ok) {
      return NextResponse.json(
        { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
        { status: 503 },
      );
    }
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan link foto." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
      );
    }
    const photos = await getGalleryPhotosByIds(event.id, photoIds);
    return NextResponse.json(
      { photos, hasMore: false },
      { headers: { "Cache-Control": "no-store" } },
    );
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
      { error: "Ukuran foto terlalu besar. Maksimal 4 MB." },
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

  const rate = await consumeRateLimit(
    request,
    `photo-upload:${event.id}`,
    240,
    60 * 60,
  );
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
      { status: 503 },
    );
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Batas upload sementara acara ini tercapai. Coba lagi nanti." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  const buffer = await file.arrayBuffer();
  const assetId = crypto.randomUUID();
  const path = `${event.id}/${assetId}.${extension}`;
  const thumbPathCandidate = `${event.id}/thumbs/${assetId}.webp`;

  let thumbBuffer: Buffer;
  try {
    const source = Buffer.from(buffer);
    const metadata = await sharp(source, { limitInputPixels: 40_000_000 }).metadata();
    const expectedFormat =
      extension === "jpg" ? "jpeg" : extension;
    if (metadata.format !== expectedFormat) {
      return NextResponse.json(
        { error: "Isi file tidak sesuai dengan format gambar yang dipilih." },
        { status: 415 },
      );
    }

    thumbBuffer = await sharp(source, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 480, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();
  } catch (error) {
    console.error(
      "generate thumbnail",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: "File gambar rusak atau tidak dapat diproses." },
      { status: 415 },
    );
  }

  const { error: uploadError } = await client.storage
    .from(PHOTO_BUCKET)
    .upload(path, buffer, {
      contentType: file.type,
      cacheControl: "300",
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
  if (thumbBuffer.length > 0) {
    const { error: thumbError } = await client.storage
      .from(PHOTO_BUCKET)
      .upload(thumbPathCandidate, thumbBuffer, {
        contentType: "image/webp",
        cacheControl: "300",
        upsert: false,
      });
    if (thumbError) {
      console.error("upload thumbnail", thumbError.message);
    } else {
      thumbPath = thumbPathCandidate;
    }
  }

  let signedUrls: Map<string, string>;
  try {
    signedUrls = await signedPhotoUrls(
      thumbPath ? [path, thumbPath] : [path],
    );
  } catch (error) {
    console.error(
      "sign uploaded photo",
      error instanceof Error ? error.message : error,
    );
    const { error: cleanupError } = await client.storage
      .from(PHOTO_BUCKET)
      .remove(thumbPath ? [path, thumbPath] : [path]);
    if (cleanupError) {
      console.error("cleanup unsigned upload", cleanupError.message);
    }
    return NextResponse.json(
      { error: "Gagal menyiapkan link foto sementara." },
      { status: 500 },
    );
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
    const { error: cleanupError } = await client.storage
      .from(PHOTO_BUCKET)
      .remove(thumbPath ? [path, thumbPath] : [path]);
    if (cleanupError) {
      console.error("cleanup failed insert", cleanupError.message);
    }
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
        url: signedUrls.get(path),
        thumbUrl: thumbPath ? (signedUrls.get(thumbPath) ?? null) : null,
      },
    },
    { status: 201 },
  );
}

async function readJsonBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Galeri belum dikonfigurasi. Hubungi host acara." },
      { status: 503 },
    );
  }
  const rate = await consumeRateLimit(request, "host-moderation-write", 60, 60);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
      { status: 503 },
    );
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak perubahan moderasi. Coba lagi sebentar." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }
  if (!isHostRequest(request)) {
    return NextResponse.json(
      { error: "Passcode host salah." },
      { status: 401 },
    );
  }

  const body = await readJsonBody(request);
  const eventSlug = String(body?.eventSlug ?? "").trim();
  const photoId = String(body?.photoId ?? "").trim();
  const hidden = body?.hidden;

  if (
    !eventSlug ||
    !UUID_PATTERN.test(photoId) ||
    typeof hidden !== "boolean"
  ) {
    return NextResponse.json(
      { error: "Data moderasi tidak valid." },
      { status: 400 },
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

  const { data, error } = await client
    .from("photos")
    .update({ hidden_at: hidden ? new Date().toISOString() : null })
    .eq("event_id", event.id)
    .eq("id", photoId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("moderate photo", error.message);
    return NextResponse.json(
      { error: "Gagal memperbarui status foto." },
      { status: 500 },
    );
  }
  if (!data) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  revalidatePath(`/e/${event.slug}/gallery`);
  return NextResponse.json({ photo: { id: photoId, hidden } });
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Galeri belum dikonfigurasi. Hubungi host acara." },
      { status: 503 },
    );
  }
  const rate = await consumeRateLimit(request, "host-moderation-write", 60, 60);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
      { status: 503 },
    );
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak perubahan moderasi. Coba lagi sebentar." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }
  if (!isHostRequest(request)) {
    return NextResponse.json(
      { error: "Passcode host salah." },
      { status: 401 },
    );
  }

  const body = await readJsonBody(request);
  const eventSlug = String(body?.eventSlug ?? "").trim();
  const photoId = String(body?.photoId ?? "").trim();

  if (!eventSlug || !UUID_PATTERN.test(photoId)) {
    return NextResponse.json(
      { error: "Data moderasi tidak valid." },
      { status: 400 },
    );
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  const photo = await getPhotoRecord(event.id, photoId);
  if (!photo) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  const { error: hideError } = await client
    .from("photos")
    .update({ hidden_at: new Date().toISOString() })
    .eq("event_id", event.id)
    .eq("id", photoId);
  if (hideError) {
    console.error("hide before delete", hideError.message);
    return NextResponse.json(
      { error: "Gagal menyembunyikan foto sebelum dihapus." },
      { status: 500 },
    );
  }

  const paths = [photo.path, photo.thumb_path].filter(
    (value): value is string => Boolean(value),
  );
  if (paths.length > 0) {
    const { error: storageError } = await client.storage
      .from(PHOTO_BUCKET)
      .remove(paths);
    if (storageError) {
      console.error("delete photo storage", storageError.message);
      revalidatePath(`/e/${event.slug}/gallery`);
      return NextResponse.json(
        {
          error:
            "Foto sudah disembunyikan, tetapi file belum terhapus. Coba hapus lagi.",
          hidden: true,
        },
        { status: 502 },
      );
    }
  }

  const { error: deleteError } = await client
    .from("photos")
    .delete()
    .eq("event_id", event.id)
    .eq("id", photoId);
  if (deleteError) {
    console.error("delete photo row", deleteError.message);
    return NextResponse.json(
      {
        error:
          "File sudah dihapus, tetapi datanya belum. Coba hapus lagi untuk menyelesaikan.",
        hidden: true,
      },
      { status: 500 },
    );
  }

  revalidatePath(`/e/${event.slug}/gallery`);
  return NextResponse.json({ deleted: true });
}

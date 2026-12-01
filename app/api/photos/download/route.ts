import { NextResponse } from "next/server";

import { getEventBySlug, getPhotoRecord } from "@/lib/events";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  getServiceClient,
  isSupabaseConfigured,
  signedPhotoDownloadUrl,
} from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Galeri belum dikonfigurasi." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const eventSlug = (searchParams.get("eventSlug") ?? "").trim();
  const photoId = (searchParams.get("photoId") ?? "").trim();
  if (!eventSlug || !UUID_PATTERN.test(photoId)) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 400 });
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  const rate = await consumeRateLimit(
    request,
    `photo-download:${event.id}`,
    120,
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
      { error: "Batas unduhan sementara tercapai. Coba lagi nanti." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const photo = await getPhotoRecord(event.id, photoId);
  if (!photo || photo.hidden_at) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  const extension = photo.path.split(".").pop()?.toLowerCase();
  const safeExtension =
    extension && /^[a-z0-9]{1,8}$/.test(extension) ? extension : "jpg";

  try {
    const signedUrl = await signedPhotoDownloadUrl(
      photo.path,
      `kirakii-${photo.id}.${safeExtension}`,
    );
    return new Response(null, {
      status: 302,
      headers: {
        Location: signedUrl,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyiapkan unduhan foto." },
      { status: 500 },
    );
  }
}

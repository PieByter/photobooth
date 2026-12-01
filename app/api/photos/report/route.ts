import { NextResponse } from "next/server";

import { getEventBySlug, getGalleryPhoto } from "@/lib/events";
import { anonymousClientHash, consumeRateLimit } from "@/lib/rate-limit";
import { getServiceClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Galeri belum dikonfigurasi." },
      { status: 503 },
    );
  }

  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format laporan tidak valid." },
      { status: 400 },
    );
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return NextResponse.json(
      { error: "Format laporan tidak valid." },
      { status: 400 },
    );
  }
  const body = value as {
    eventSlug?: unknown;
    photoId?: unknown;
    reason?: unknown;
  };
  if (
    typeof body.eventSlug !== "string" ||
    typeof body.photoId !== "string" ||
    (body.reason !== undefined && typeof body.reason !== "string")
  ) {
    return NextResponse.json(
      { error: "Data laporan tidak valid." },
      { status: 400 },
    );
  }

  const eventSlug = body.eventSlug.trim();
  const photoId = body.photoId.trim();
  const reason = (body.reason ?? "user_report").trim().slice(0, 200) || "user_report";

  if (!eventSlug || !UUID_PATTERN.test(photoId)) {
    return NextResponse.json(
      { error: "Data laporan tidak valid." },
      { status: 400 },
    );
  }

  const event = await getEventBySlug(eventSlug);
  if (!event) {
    return NextResponse.json({ error: "Acara tidak ditemukan." }, { status: 404 });
  }

  const rate = await consumeRateLimit(
    request,
    `photo-report:${event.id}`,
    10,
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
      { error: "Batas laporan sementara tercapai. Coba lagi nanti." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  const photo = await getGalleryPhoto(event.id, photoId);
  if (!photo) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  let reporterHash: string;
  try {
    reporterHash = anonymousClientHash(request);
  } catch {
    return NextResponse.json(
      { error: "Gagal memverifikasi laporan." },
      { status: 503 },
    );
  }
  const reportDay = new Date().toISOString().slice(0, 10);
  const { data, error } = await client
    .from("photo_reports")
    .insert({
      photo_id: photo.id,
      reason,
      reporter_hash: reporterHash,
      report_day: reportDay,
    })
    .select("id")
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Foto ini sudah kamu laporkan hari ini." },
        { status: 409 },
      );
    }
    console.error("report photo", error?.message);
    return NextResponse.json(
      { error: "Gagal mengirim laporan." },
      { status: 500 },
    );
  }

  return NextResponse.json({ report: { id: data.id } }, { status: 201 });
}

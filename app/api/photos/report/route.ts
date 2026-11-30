import { NextResponse } from "next/server";

import { getEventBySlug, getGalleryPhoto } from "@/lib/events";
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

  let body: { eventSlug?: string; photoId?: string; reason?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: "Format laporan tidak valid." },
      { status: 400 },
    );
  }

  const eventSlug = (body.eventSlug ?? "").trim();
  const photoId = (body.photoId ?? "").trim();
  const reason =
    (body.reason ?? "user_report").trim().slice(0, 200) || "user_report";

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

  const photo = await getGalleryPhoto(event.id, photoId);
  if (!photo) {
    return NextResponse.json({ error: "Foto tidak ditemukan." }, { status: 404 });
  }

  const client = getServiceClient();
  if (!client) {
    return NextResponse.json({ error: "Galeri belum siap." }, { status: 503 });
  }

  const { data, error } = await client
    .from("photo_reports")
    .insert({ photo_id: photo.id, reason })
    .select("id")
    .single();

  if (error || !data) {
    console.error("report photo", error?.message);
    return NextResponse.json(
      { error: "Gagal mengirim laporan." },
      { status: 500 },
    );
  }

  return NextResponse.json({ report: { id: data.id } }, { status: 201 });
}

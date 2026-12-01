import { NextResponse } from "next/server";

import { expectedHostPasscode } from "@/lib/host-auth";
import { consumeRateLimit } from "@/lib/rate-limit";
import {
  isLayoutId,
  isThemeId,
  type LayoutId,
  type ThemeId,
} from "@/lib/themes";
import { getServiceClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { randomCode, slugify } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type CreateEventBody = {
  name?: string;
  welcome?: string;
  theme?: string;
  layout?: string;
  lockTheme?: boolean;
  lockLayout?: boolean;
  passcode?: string;
};

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local.",
      },
      { status: 503 },
    );
  }

  const expected = expectedHostPasscode();
  if (!expected) {
    return NextResponse.json(
      { error: "HOST_PASSCODE belum diatur di server." },
      { status: 503 },
    );
  }

  const rate = await consumeRateLimit(request, "event-create", 10, 60 * 60);
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Proteksi rate limit belum siap. Jalankan migrasi Supabase terbaru." },
      { status: 503 },
    );
  }
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan. Coba lagi dalam satu jam." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfter) } },
    );
  }

  let body: CreateEventBody;
  try {
    const value: unknown = await request.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return NextResponse.json(
        { error: "Format request tidak valid." },
        { status: 400 },
      );
    }
    body = value as CreateEventBody;
  } catch {
    return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
  }

  if (typeof body.passcode !== "string" || body.passcode !== expected) {
    return NextResponse.json({ error: "Passcode salah." }, { status: 401 });
  }

  if (
    (body.name !== undefined && typeof body.name !== "string") ||
    (body.welcome !== undefined && typeof body.welcome !== "string") ||
    (body.lockTheme !== undefined && typeof body.lockTheme !== "boolean") ||
    (body.lockLayout !== undefined && typeof body.lockLayout !== "boolean")
  ) {
    return NextResponse.json({ error: "Format request tidak valid." }, { status: 400 });
  }

  const name = (body.name ?? "").trim();
  const welcome = (body.welcome ?? "").trim();
  if (name.length < 2 || name.length > 60) {
    return NextResponse.json(
      { error: "Nama acara harus 2–60 karakter." },
      { status: 400 },
    );
  }
  if (welcome.length > 160) {
    return NextResponse.json(
      { error: "Pesan sambutan maksimal 160 karakter." },
      { status: 400 },
    );
  }
  if (!isThemeId(body.theme) || !isLayoutId(body.layout)) {
    return NextResponse.json({ error: "Tema atau layout tidak valid." }, { status: 400 });
  }

  const theme = body.theme as ThemeId;
  const layout = body.layout as LayoutId;
  const client = getServiceClient();
  if (!client) {
    return NextResponse.json(
      { error: "Supabase client tidak tersedia." },
      { status: 503 },
    );
  }

  const base = slugify(name) || "acara";
  let lastError: string | null = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const slug = `${base}-${randomCode(4)}`;
    const { data, error } = await client
      .from("events")
      .insert({
        slug,
        name,
        welcome: welcome || null,
        theme,
        layout,
        lock_theme: Boolean(body.lockTheme),
        lock_layout: Boolean(body.lockLayout),
      })
      .select("*")
      .single();

    if (!error && data) {
      return NextResponse.json({ event: data }, { status: 201 });
    }

    lastError = error?.message ?? "Gagal membuat acara.";
    if (error && error.code !== "23505") break;
  }

  console.error("create event", lastError);
  return NextResponse.json(
    { error: "Gagal membuat acara. Coba lagi sebentar lagi." },
    { status: 500 },
  );
}

-- KiraKira Photobooth · Supabase schema
-- Jalankan seluruh file ini di Supabase Dashboard → SQL Editor.
-- Server memakai service role key; anon key tidak dipakai di aplikasi.

create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  welcome text,
  theme text not null default 'aurora',
  layout text not null default 'strip',
  lock_theme boolean not null default false,
  lock_layout boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists events_slug_idx on public.events (slug);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  path text not null,
  thumb_path text,
  theme text,
  layout text,
  hidden_at timestamptz,
  created_at timestamptz not null default now()
);

-- Untuk database yang sudah ada sebelum thumbnail/moderasi diperkenalkan.
alter table public.photos add column if not exists thumb_path text;
alter table public.photos add column if not exists hidden_at timestamptz;

create index if not exists photos_event_idx
  on public.photos (event_id, created_at desc);

create index if not exists photos_visible_idx
  on public.photos (event_id, created_at desc)
  where hidden_at is null;

create table if not exists public.photo_reports (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  reason text not null default 'user_report',
  reporter_hash text,
  report_day date,
  created_at timestamptz not null default now()
);

alter table public.photo_reports add column if not exists reporter_hash text;
alter table public.photo_reports add column if not exists report_day date;

create index if not exists photo_reports_photo_idx
  on public.photo_reports (photo_id, created_at desc);

create unique index if not exists photo_reports_daily_reporter_idx
  on public.photo_reports (photo_id, reporter_hash, report_day)
  where reporter_hash is not null and report_day is not null;

-- Atomic fixed-window limiter. The rate key contains an HMAC of the client
-- address, never the raw address. A service-role-only RPC avoids RLS exposure.
create table if not exists public.api_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null default 0
);

alter table public.api_rate_limits enable row level security;

create or replace function public.consume_api_rate_limit(
  p_rate_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
  now_at timestamptz := clock_timestamp();
begin
  if p_limit < 1 or p_window_seconds < 1 or length(p_rate_key) > 300 then
    raise exception 'invalid rate limit arguments';
  end if;

  insert into public.api_rate_limits as current_limit (
    rate_key,
    window_started_at,
    request_count
  )
  values (p_rate_key, now_at, 1)
  on conflict (rate_key) do update
  set
    window_started_at = case
      when current_limit.window_started_at <=
        now_at - make_interval(secs => p_window_seconds)
      then now_at
      else current_limit.window_started_at
    end,
    request_count = case
      when current_limit.window_started_at <=
        now_at - make_interval(secs => p_window_seconds)
      then 1
      else current_limit.request_count + 1
    end
  returning request_count into current_count;

  return current_count <= p_limit;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer)
  to service_role;

-- Semua akses lewat server (service role). RLS aktif tanpa policy publik.
alter table public.events enable row level security;
alter table public.photos enable row level security;
alter table public.photo_reports enable row level security;

-- Storage bucket untuk file photostrip.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'photobooth',
  'photobooth',
  false,
  4194304,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Opsional: kalau nanti mau membaca galeri langsung dari client dengan anon key,
-- tambahkan policy select. Saat ini aplikasi tidak membutuhkannya.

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
  created_at timestamptz not null default now()
);

create index if not exists photo_reports_photo_idx
  on public.photo_reports (photo_id, created_at desc);

-- Semua akses lewat server (service role). RLS aktif tanpa policy publik.
alter table public.events enable row level security;
alter table public.photos enable row level security;
alter table public.photo_reports enable row level security;

-- Storage bucket untuk file photostrip.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'photobooth',
  'photobooth',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Opsional: kalau nanti mau membaca galeri langsung dari client dengan anon key,
-- tambahkan policy select. Saat ini aplikasi tidak membutuhkannya.

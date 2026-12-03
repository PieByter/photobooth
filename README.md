# KiraKira Photobooth

Photobooth berbasis browser dengan 8 tema musiman, UI **liquid glass** ala iOS terbaru, dan galeri acara. Dibuat dengan **Next.js 16**, **Supabase**, dan siap deploy ke **Vercel**.

> Momen biasa, kilau luar biasa.

**Dokumen produk:** [`prd.md`](prd.md) — visi, target pengguna, requirements, model data, metrik, dan roadmap.

## Fitur

- **8 tema siap pakai** — Aurora (signature), Halloween, Natal, Imlek, Valentine, Ulang Tahun, Tahun Baru, Lebaran.
- **Tema mengubah semuanya** — palet, ambient, partikel, stiker, copy, dan bingkai photostrip.
- **Kamera langsung di browser** — countdown 3 detik, flash, suara shutter, mirror, ganti kamera depan/belakang.
- **Upload per frame** — isi 4 slot satu per satu atau pilih 4 foto sekaligus; setiap foto dinormalisasi ke 4:3 sebelum dirangkai. Tersedia juga opsi “pakai foto 1 untuk semua pose”.
- **Retake per pose** — di layar review, ketuk salah satu pose untuk memotret ulang dengan kamera atau menggantinya lewat upload; pose lain tetap utuh.
- **7 layout** — strip 4 pose, trio 3 pose, grid 2×2, grid 6, single, polaroid, dan film strip. Layout bisa diganti dari dock walau kamera belum aktif.
- **Timer pose 3/5/10 detik** — atur jeda countdown langsung dari layar kamera; pilihan berlaku untuk sesi baru dan retake.
- **5 filter** — Natural, Glow, Golden, Film, Mono.
- **Render photostrip 1080–1440 px** langsung di canvas, lengkap dengan tanggal, nama acara, dan stiker tema.
- **Unduh / bagikan** — pakai Web Share API di HP, fallback ke download.
- **Acara & galeri** — host membuat acara di `/host`, memilih tema, mengunci tema/layout, lalu membagikan QR + link. Tamu menyimpan photostrip ke galeri acara.
- **Galeri live** — foto baru dicek tiap 12 detik dan muncul sebagai badge “N foto baru” tanpa reload; lightbox tetap stabil saat daftar bertambah.
- **Mode slideshow acara** — `/e/<slug>/gallery?mode=slideshow`: fullscreen, auto-rotate 5 detik, QR “Ambil foto di sini”, kontrol pause/prev/next, dan Wake Lock.
- **Thumbnail & pagination** — upload membuat thumbnail WebP ±480 px; grid memuat 24 foto per halaman dengan cursor, jadi acara besar tetap ringan.
- **OG image & permalink foto** — link acara/galeri punya preview WhatsApp yang menarik; setiap photostrip punya halaman publik `/e/<slug>/p/<photoId>`.
- **PWA & offline** — installable di Android/iOS lewat “Add to Home Screen”, service worker menyimpan landing + studio, ada fallback offline, dan antrean upload galeri berbasis IndexedDB: foto yang gagal saat sinyal acara jelek dicoba ulang otomatis saat online.
- **Moderasi host & laporan tamu** — `/e/<slug>/gallery?mode=moderate` dengan passcode host untuk menyembunyikan/menghapus foto; tamu bisa menekan **Laporkan** dari lightbox.
- **Tanpa Supabase tetap jalan** — studio, kamera, tema, render, dan unduh bekerja penuh. Supabase hanya dibutuhkan untuk acara + galeri.
- **Liquid glass design system** — backdrop blur + saturasi, border gradien, specular highlight, squircle radius, ambient mesh, grain, dan animasi spring.

## Tech stack

| Bagian | Teknologi |
| --- | --- |
| App | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS v4 + design system CSS custom |
| Database & storage | Supabase Postgres + Storage |
| Deploy | Vercel |
| Ikon | Lucide |
| QR | `qrcode` |
| Aset | Twemoji (CC-BY 4.0), foto demo Unsplash |

## Menjalankan lokal

Butuh **Node.js 22+** (Supabase Storage SDK yang dipakai project mensyaratkan Node 22).

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev
```

Buka `http://localhost:3000`.

Tanpa Supabase, semua fitur studio tetap bisa dicoba. Halaman `/host` akan menampilkan catatan setup.

> Service worker hanya didaftarkan di production. Untuk menguji PWA/offline, jalankan `npm run build && npm start`, bukan `npm run dev`.

### Setup Supabase (untuk acara & galeri)

1. Buat project di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, tempel isi [`supabase/schema.sql`](supabase/schema.sql), lalu **Run**. File ini membuat tabel `events`, `photos`, `photo_reports`, tabel/routine rate limit, index, RLS, bucket private `photobooth`, kolom `thumb_path`, dan kolom `hidden_at` untuk moderasi. Untuk project yang sudah ada, jalankan ulang file ini agar seluruh migrasi `if not exists` dan fungsi rate limit ikut diterapkan.
3. Buka **Project Settings → API**:
   - salin **Project URL** ke `NEXT_PUBLIC_SUPABASE_URL`
   - salin **service_role key** ke `SUPABASE_SERVICE_ROLE_KEY`
4. Isi juga `HOST_PASSCODE` (passcode untuk membuat acara) dan `NEXT_PUBLIC_SITE_URL`.
5. Restart `npm run dev`.

> **Penting:** `SUPABASE_SERVICE_ROLE_KEY` hanya boleh ada di server. Jangan pernah memberi prefix `NEXT_PUBLIC_`. Aplikasi ini tidak memakai Supabase client di browser; upload dan baca galeri lewat route handler server.

### Environment variables

| Variable | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | disarankan | URL publik, dipakai metadata & QR |
| `NEXT_PUBLIC_SUPABASE_URL` | untuk acara | Project URL Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | untuk acara | Service role key, server-only |
| `HOST_PASSCODE` | production | Passcode membuat acara. Di development, fallback `kirakii` |

### Deploy ke Vercel

1. Push repo ke GitHub.
2. Import project di Vercel.
3. Tambahkan environment variables di atas (production & preview).
4. Pastikan project memakai **Node.js 22** (dibatasi lewat `engines` di `package.json`) lalu deploy. Kamera butuh HTTPS — Vercel sudah menyediakannya.
5. Jalankan `supabase/schema.sql` di project Supabase yang dipakai production sebelum menerima upload.

## Alur pemakaian

### Studio bebas

`/` → **Mulai photobooth** → `/booth` → pilih tema/filter/layout → nyalakan kamera → tekan shutter → 4 pose → unduh/bagikan.

Bisa juga upload foto kalau kamera tidak tersedia:

`/booth` → **Unggah foto** → pilih 4 foto sekaligus atau isi tiap slot satu per satu → **Buat photostrip**.

Upload foto juga tetap tersedia saat kamera aktif lewat ikon gambar di pojok kanan atas preview kamera.

### Acara

1. Buka `/host`.
2. Isi nama acara, pilih tema + layout, atur kunci tema/layout, masukkan passcode.
3. Salin link atau QR: `/e/<slug>`.
4. Tamu foto → **Simpan ke galeri**.
5. Galeri: `/e/<slug>/gallery`.
6. Untuk layar acara, buka **Layar acara** atau `/e/<slug>/gallery?mode=slideshow`.
7. Klik ikon tautan di lightbox untuk membuka halaman foto yang bisa dibagikan.
8. Untuk moderasi, buka **Kelola** atau `/e/<slug>/gallery?mode=moderate`, lalu masukkan passcode host.

Tema acara bisa dikunci untuk keseragaman, atau dibiarkan agar tamu bebas memilih 8 tema.

## Struktur project

```
app/
  page.tsx                  # landing + showcase tema
  booth/page.tsx            # studio bebas
  host/page.tsx             # host studio
  e/[slug]/page.tsx         # booth acara
  e/[slug]/gallery/page.tsx # galeri acara
  e/[slug]/p/[photoId]/page.tsx # permalink foto
  api/events/route.ts       # buat acara (passcode)
  api/photos/route.ts       # upload + thumbnail + polling/pagination + moderasi
  api/photos/download/route.ts # unduh melalui signed URL terbaru
  api/photos/report/route.ts # laporan foto dari tamu
  api/og/route.tsx          # OG image acara/galeri/foto
  globals.css               # liquid glass design system
components/
  Ambient.tsx               # background + partikel per tema
  ThemeArt.tsx              # artwork kartu tema
  booth/Booth.tsx           # kamera, countdown, render, review
  gallery/GalleryGrid.tsx   # masonry + lightbox
  gallery/GallerySlideshow.tsx # mode layar acara
  gallery/GalleryModeration.tsx # moderasi host
  gallery/useLiveGallery.ts # polling foto baru
  host/HostStudio.tsx       # form acara + QR
  pwa/InstallPrompt.tsx     # banner install Android/iOS
  pwa/OfflineUploadQueue.tsx # retry upload galeri dari IndexedDB
  pwa/ServiceWorkerRegister.tsx # registrasi SW production
lib/
  themes.ts                 # konfigurasi 8 tema + filter + layout
  render-strip.ts           # canvas renderer photostrip
  supabase/server.ts        # service-role client (server only)
  events.ts                 # query event, galeri, foto, moderasi
  host-auth.ts              # validasi passcode host
  offline-uploads.ts        # antrean upload galeri saat offline (IndexedDB)
  sfx.ts                    # suara shutter/countdown via WebAudio
supabase/schema.sql         # tabel, RLS, storage bucket
public/sw.js                # service worker + offline fallback
public/icons/               # ikon PWA 192/512/maskable/apple
public/stickers/            # 36 SVG Twemoji
public/demo/                # 4 foto demo (Unsplash)
```

## Menambah tema baru

Tema sepenuhnya data-driven.

1. **Stiker**: cari codepoint emoji di [Twemoji](https://github.com/jdecked/twemoji), download SVG-nya ke `public/stickers/<codepoint>.svg`.
2. **Konfigurasi**: tambah objek ke array `THEMES` di `lib/themes.ts`:
   - `colors` — background, glow, accent, paper bingkai
   - `pattern` — `sparkle | bats | plaid | clouds | hearts | confetti | fireworks`
   - `stickers` — urutan codepoint stiker
   - `particles` — jenis animasi (`fall`, `float`, `sway`, `rise`, `twinkle`)
   - `greeting`, `badge`, `defaultFilter`
3. **Tampilkan di landing**: tambah id ke `themeOrder` dan sementara di `app/page.tsx`.
4. **Preview kartu**: tambah id ke `PHOTOS` / `PHOTO_FILTERS` di `components/ThemeArt.tsx` (opsional).
5. Kalau butuh pola canvas baru, tambah cabang di `drawPattern()` pada `lib/render-strip.ts`.

Tema baru otomatis muncul di theme sheet studio dan form host.

## Desain liquid glass

Beberapa lapisan yang membuat UI terasa seperti kaca:

- `.glass` — gradient translucent + `backdrop-filter: blur(30px) saturate(165%)`.
- `.glass::before` — border 1px gradient dengan `mask-composite: exclude`, meniru pantulan tepi kaca.
- `.glass::after` — specular highlight radial + tint aksen tema.
- `box-shadow` inset atas/bawah untuk ketebalan material.
- Background ambient: tiga blob warna tema, beam, grain SVG `feTurbulence`, vignette.
- Aksen, tombol, dan partikel mengambil CSS variables dari tema aktif (`--t-accent`, `--t-glow1`, dst).
- Motion: easing spring, float chip, partikel bertema, scroll reveal berbasis `animation-timeline: view()`.
- Semua animasi dimatikan otomatis pada `prefers-reduced-motion`.

File utama: [`app/globals.css`](app/globals.css).

## Catatan keamanan & produksi

- RLS aktif dan **tanpa policy** — tabel hanya diakses lewat service role di server.
- Bucket `photobooth` private. Galeri memakai signed URL 5 menit dan memperbaruinya otomatis setiap 2 menit selama halaman aktif; permalink membuat URL media baru saat dibuka. Setelah migrasi, URL publik lama tidak berlaku lagi.
- Upload galeri bersifat anonim (tamu tidak login). Rate limit berbasis IP-HMAC ada di database untuk pembuatan acara, upload, laporan, download, dan refresh URL. Batas upload adalah 240 per IP/acara/jam; laporan 10 per IP/acara/jam. Turnstile/WAF tetap disarankan untuk acara besar.
- `HOST_PASSCODE` bukan sistem auth penuh. Mode moderasi memakai header `x-host-passcode` dan menyimpannya di `sessionStorage`; untuk multi-host, ganti dengan Supabase Auth + RLS per pemilik acara.
- Body limit Vercel serverless sekitar 4.5 MB. Route dan bucket membatasi upload ke 4 MB untuk memberi ruang bagi multipart overhead. Upload langsung dengan signed URL belum diterapkan.
- Foto yang gagal diunggah saat offline disimpan di IndexedDB (maks. 12 item × 4 MB) dan dicoba ulang saat online/tab aktif. Background Sync lintas-tab belum aktif.
- Rate limit memakai tabel `api_rate_limits` dan RPC `consume_api_rate_limit`; jalankan `supabase/schema.sql` sebelum menggunakan route acara/foto.
- Filter canvas memakai `CanvasRenderingContext2D.filter`; browser lama yang tidak mendukung akan menghasilkan foto tanpa filter (tetap bisa diunduh).

## Aset & lisensi

- **Twemoji** — grafik CC-BY 4.0, kode MIT. Sumber: [github.com/jdecked/twemoji](https://github.com/jdecked/twemoji). Attribution lengkap ada di [`public/stickers/LICENSE.md`](public/stickers/LICENSE.md).
- **Foto demo** — [Unsplash](https://unsplash.com) (Unsplash License):
  - `photo-1524504388940-b1c1722653e1`
  - `photo-1534528741775-53994a69daeb`
  - `photo-1527980965255-d3b416303d12`
  - `photo-1517841905240-472988babdf9`
- Font: Inter + Instrument Serif via Google Fonts / `next/font`.

## Script

```bash
npm run dev        # development
npm run build      # production build
npm run start      # jalankan hasil build
npm run typecheck  # TypeScript check
```

---

Dibuat dengan kilau. Kalau mau, tema bisa ditambah tanpa menyentuh komponen kamera sama sekali.

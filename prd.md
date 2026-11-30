# PRD — KiraKira Photobooth

Dokumen ini adalah acuan produk untuk KiraKira Photobooth. Isinya mencakup kondisi produk saat ini, kebutuhan pengguna, functional & non-functional requirements, model data, metrik, roadmap, dan kriteria rilis.

| Field | Nilai |
| --- | --- |
| Nama produk | KiraKira Photobooth |
| Versi dokumen | 1.7 |
| Tanggal | 30 November 2026 |
| Status | Living document |
| Pemilik | Product & Engineering |
| Basis kode | commit `d7141a1` |
| Dokumen terkait | [`README.md`](README.md), [`AGENTS.md`](AGENTS.md), [`supabase/schema.sql`](supabase/schema.sql) |

### Riwayat perubahan

| Versi | Tanggal | Perubahan |
| --- | --- | --- |
| 1.0 | 30 November 2026 | Dokumen produk awal: visi, persona, requirements, data model, roadmap, risiko. |
| 1.1 | 30 November 2026 | Menambahkan backlog terperinci GAL/BOO/EVT/TEC, spesifikasi implementasi, acceptance criteria, update roadmap, risiko, dan kriteria rilis. |
| 1.2 | 30 November 2026 | Implementasi GAL-01: galeri live dengan polling 12 detik, badge foto baru, dan endpoint `GET /api/photos`. |
| 1.3 | 30 November 2026 | Implementasi GAL-02: mode slideshow layar acara dengan auto-rotate 5 detik, QR overlay, kontrol, dan Wake Lock. |
| 1.4 | 30 November 2026 | Implementasi GAL-04/GAL-05: thumbnail WebP saat upload, grid memakai thumbnail, dan pagination cursor 24 foto per halaman. |
| 1.5 | 30 November 2026 | Implementasi GAL-06/GAL-07: OG image dinamis untuk acara/galeri/foto dan halaman permalink per photostrip. |
| 1.6 | 30 November 2026 | Implementasi PWA: manifest installable, ikon PNG/maskable, service worker, offline shell, dan install prompt Android/iOS. |
| 1.7 | 30 November 2026 | Implementasi GAL-03: moderasi host (sembunyikan/hapus), laporan tamu, halaman mode host, dan filter foto tersembunyi. |

---

## 1. Ringkasan eksekutif

KiraKira Photobooth adalah photobooth berbasis browser dengan tema musiman dan galeri acara. Tamu tidak perlu mengunduh aplikasi atau membuat akun: buka link, izinkan kamera, berpose, lalu unduh atau bagikan photostrip. Host dapat membuat acara, memilih tema dan layout, mengunci preferensi, membagikan QR, dan mengumpulkan semua photostrip tamu dalam satu galeri.

Produk saat ini sudah memiliki alur inti yang lengkap: studio bebas, upload foto, render photostrip di canvas, share/download, pembuatan acara, booth acara, dan galeri Supabase. Fokus pengembangan berikutnya adalah meningkatkan keandalan produksi, pengalaman galeri, personalisasi photostrip, dan kesiapan untuk penggunaan komersial/multi-host.

## 2. Latar belakang & problem statement

### Masalah yang diselesaikan

1. **Photobooth fisik mahal dan tidak fleksibel.** Sewa booth, operator, dan cetak foto membatasi jumlah tamu serta memakan biaya per acara.
2. **Antrean di depan satu perangkat.** Tamu harus bergiliran, sementara pemilik acara ingin semua orang bisa ikut serta.
3. **Souvenir digital sering tidak terasa "spesial".** Foto ponsel biasa tidak memiliki bingkai, tema, atau pengalaman berpose yang membuatnya layak dibagikan.
4. **Host kehilangan momen kolektif.** Foto tersebar di banyak ponsel dan tidak pernah terkumpul menjadi galeri acara.
5. **Solusi photobooth online yang ada sering memaksa install, login, atau berlangganan** sebelum pengguna bisa mencoba.

### Peluang

- Pengguna Indonesia sangat aktif di WhatsApp/Instagram; photostrip yang siap dibagikan memiliki potensi penyebaran organik.
- Acara seperti pernikahan, ulang tahun, gathering kantor, dan perayaan musiman membutuhkan souvenir digital yang murah dan cepat.
- Tema musiman (Imlek, Lebaran, Natal, Valentine) menciptakan relevansi lokal yang kuat.

## 3. Visi & tujuan produk

### Visi

> Photobooth online paling mudah dan paling berkilau untuk momen sosial di Indonesia — tanpa install, tanpa antre, langsung dari browser.

### Tujuan produk

| ID | Tujuan | Ukuran keberhasilan |
| --- | --- | --- |
| G1 | Tamu bisa menyelesaikan sesi foto tanpa instruksi tambahan | Sesi selesai < 3 menit; completion rate ≥ 70% |
| G2 | Host bisa membuat dan membagikan acara dalam hitungan menit | Event dibuat < 5 menit; success rate ≥ 95% |
| G3 | Hasil photostrip terasa premium dan layak dibagikan | Share/download rate ≥ 50% dari sesi yang berhasil |
| G4 | Galeri acara menjadi kenangan bersama | Save-to-gallery ≥ 30% dari sesi acara |
| G5 | Produk aman dipakai publik secara anonim | Tidak ada insiden penyalahgunaan kritis; error rate upload < 2% |

### Non-goals (saat ini)

- Menggantikan fotografer profesional atau kamera DSLR.
- Aplikasi native iOS/Android.
- Layanan cetak fisik dan pengiriman foto.
- Platform SaaS multi-tenant berbayar dengan billing otomatis.
- Editor foto profesional (layer, masking, color grading tingkat lanjut).
- Video call atau fitur sosial di luar galeri acara.

## 4. Target pengguna & persona

### Persona 1 — Host acara (utama)

- **Profil:** Rina, 28 tahun, merencanakan pernikahan atau ulang tahun keluarga.
- **Kebutuhan:** Souvenir digital untuk tamu, tema yang seragam, satu link/QR, galeri yang bisa dilihat semua orang.
- **Pain point:** Tidak ingin menyewa photobooth mahal; tidak mau mengelola banyak file foto.
- **Kesuksesan:** Tamu otomatis masuk ke galeri acara; host bisa membagikan QR di meja resepsi.

### Persona 2 — Tamu acara (utama)

- **Profil:** Dimas, 24 tahun, membuka link dari WhatsApp di ponsel.
- **Kebutuhan:** Cepat, menyenangkan, hasil bagus, bisa langsung dibagikan.
- **Pain point:** Malas install aplikasi atau membuat akun; koneksi acara bisa tidak stabil.
- **Kesuksesan:** Selesai 4 pose dalam < 1 menit dan langsung menyimpan/membagikan hasil.

### Persona 3 — Pengunjung studio bebas

- **Profil:** Pengguna yang menemukan situs dari media sosial atau teman.
- **Kebutuhan:** Mencoba tanpa komitmen, memilih tema, mengunduh hasil.
- **Kesuksesan:** Mencoba minimal satu sesi dan mengunduh photostrip.

### Persona 4 — Vendor / operator photobooth (masa depan)

- **Profil:** Andi, 32 tahun, menyewakan photobooth untuk banyak acara.
- **Kebutuhan:** Dashboard multi-acara, branding sendiri, moderasi, statistik, mode kiosk, keandalan.
- **Kesuksesan:** Mengelola puluhan acara tanpa harus menyentuh kode atau database.

### Persona 5 — Pengunjung galeri

- **Profil:** Keluarga/teman yang menerima link galeri setelah acara.
- **Kebutuhan:** Melihat semua photostrip, memperbesar, dan mengunduh foto favorit.
- **Kesuksesan:** Galeri cepat dibuka di ponsel dan mudah dinavigasi.

## 5. Value proposition & prinsip produk

### Value proposition

**Untuk tamu:** "Photostrip bertema yang siap dipamerkan, langsung dari browser — tanpa install, tanpa login."
**Untuk host:** "Satu link/QR untuk semua tamu, satu galeri untuk semua kenangan."

### Prinsip desain & produk

1. **Zero friction.** Tamu bisa mulai tanpa akun. Izin kamera adalah satu-satunya gate.
2. **Output first.** Setiap alur harus berujung pada photostrip yang bisa diunduh/dibagikan.
3. **Theme changes everything.** Tema mengubah warna, ambient, partikel, stiker, copy, dan bingkai canvas.
4. **Graceful degradation.** Tanpa Supabase, studio tetap berfungsi penuh. Tanpa kamera, upload tetap tersedia.
5. **Premium, bukan ramai.** Liquid glass, tipografi serif, animasi halus, dan reduced-motion support.
6. **Mobile-first.** Mayoritas tamu memakai ponsel; semua kontrol penting harus nyaman di layar kecil.
7. **Aman secara default.** Service role hanya di server; validasi input; tidak ada data sensitif di client.

## 6. Lingkup produk

### 6.1 Fitur yang sudah live

| Area | Fitur | Route/Modul |
| --- | --- | --- |
| Landing | Hero, showcase 8 tema, cara kerja, section acara, CTA, footer | `app/page.tsx` |
| Studio bebas | Kamera, upload, tema, filter, layout, render, review, download/share | `/booth`, `components/booth/Booth.tsx` |
| Tema | 8 tema musiman + pola, partikel, stiker, greeting, bingkai | `lib/themes.ts`, `lib/render-strip.ts` |
| Layout | Strip 4 pose, grid 2×2, single 1 foto | `lib/render-strip.ts` |
| Filter | Natural, Glow, Golden, Film, Mono | `lib/themes.ts` |
| Kamera | Countdown 3 detik/pose, flash, suara shutter/tick, mirror, ganti kamera | `Booth.tsx`, `lib/sfx.ts` |
| Upload | Multi-file atau per slot, normalisasi 4:3, "pakai foto 1 untuk semua" | `Booth.tsx` |
| Render | Canvas 1080–1440 px, JPEG 0.92, nama acara, tanggal, badge, stiker | `lib/render-strip.ts` |
| Distribusi | Download, Web Share API + fallback | `lib/share.ts` |
| Acara | Buat acara dengan passcode, tema/layout, kunci preferensi, QR + link | `/host`, `app/api/events/route.ts` |
| Booth acara | Tema/layout acara, welcome, lock, simpan ke galeri | `/e/[slug]` |
| Galeri | Grid masonry, lightbox, keyboard navigation, download/open, empty state | `/e/[slug]/gallery` |
| Galeri live | Polling 12 detik, badge “N foto baru”, lightbox stabil saat daftar bertambah | `/e/[slug]/gallery`, `GET /api/photos` |
| Slideshow acara | Fullscreen, auto-rotate 5 detik, QR overlay, kontrol pause/prev/next, Wake Lock | `/e/[slug]/gallery?mode=slideshow` |
| Thumbnail & pagination | Thumbnail WebP 480 px saat upload; grid 24 foto per halaman dengan cursor | `app/api/photos/route.ts`, `lib/events.ts` |
| OG image | Preview 1200×630 untuk acara, galeri, dan foto | `GET /api/og` |
| Permalink foto | Halaman publik per photostrip dengan unduh & galeri | `/e/[slug]/p/[photoId]` |
| PWA | Manifest installable, ikon 192/512/maskable, service worker, install prompt | `/manifest.webmanifest`, `/sw.js` |
| Offline | Landing + studio di-cache; fallback offline; upload queue belum | `public/sw.js` |
| Moderasi host | Sembunyikan/hapus foto + laporan tamu + mode host passcode | `/e/[slug]/gallery?mode=moderate` |
| Backend | Supabase Postgres + Storage, service-role server-only | `app/api/photos/route.ts`, `lib/supabase/server.ts` |

### 6.2 Fase berikutnya

| Prioritas | Inisiatif | Outcome |
| --- | --- | --- |
| P0 | Hardening produksi | Rate limit, HEIC, signed upload, monitoring, test (moderasi, thumbnail & pagination sudah live) |
| P1 | Privasi galeri | Private bucket + signed URL; opsi PIN (OG & permalink sudah live) |
| P2 | Personalisasi booth | Retake per pose, editor caption/stiker, logo host, layout baru, timer, kiosk (PWA installable sudah live) |
| P3 | Skala bisnis | Akun host, dashboard multi-acara, setting/privasi, guestbook, delivery, custom theme, multi-bahasa |
| P4 | Eksperimen | Background removal, GIF/boomerang, AI caption, integrasi cetak |

Rincian setiap inisiatif — termasuk spesifikasi, catatan implementasi, dan acceptance criteria — ada di [§13.5 Backlog terperinci](#135-backlog-terperinci).

### 6.3 Di luar lingkup rilis saat ini

- Pembayaran, langganan, dan billing.
- Cetak fisik atau integrasi lab foto.
- Aplikasi native.
- AI generatif untuk mengubah wajah/foto.
- Integrasi langsung ke Instagram/WhatsApp API (saat ini hanya Web Share).

## 7. User journey

### 7.1 Studio bebas

1. Pengguna membuka `/`.
2. Klik **Mulai photobooth** → `/booth`.
3. Memilih tema, filter, dan layout dari dock.
4. Menyalakan kamera atau memilih **Unggah foto**.
5. Kamera: countdown 3 detik per pose, flash, suara shutter; 4 pose diambil berurutan.
6. Sistem merender photostrip di canvas dan menampilkan layar review.
7. Pengguna memperbesar pratinjau, mengunduh, atau membagikan.
8. Pengguna bisa mengulang sesi atau mengganti tema/filter/layout.

**Alternatif tanpa kamera:** unggah 4 file sekaligus atau isi tiap slot satu per satu, lalu **Buat photostrip**.

### 7.2 Host membuat acara

1. Buka `/host`.
2. Isi nama acara dan pesan sambutan (opsional).
3. Pilih tema dan layout.
4. Atur **Kunci tema** dan/atau **Kunci layout**.
5. Masukkan `HOST_PASSCODE`.
6. Sistem membuat slug unik, menyimpan acara, dan menampilkan QR + link.
7. Host menyalin link atau mencetak QR.
8. Host membuka booth/galeri untuk mengecek.

### 7.3 Tamu di acara

1. Scan QR / buka `/e/<slug>`.
2. Melihat nama acara, welcome, dan tema yang sudah ditentukan.
3. Bila tema/layout dikunci, kontrol terkait tidak bisa diubah.
4. Berpose atau upload.
5. Di layar review: **Simpan ke galeri** (utama) atau **Unduh ke perangkat**.
6. Setelah tersimpan, tombol berubah menjadi **Lihat galeri acara**.
7. Tamu bisa mengambil foto lagi.

### 7.4 Melihat galeri

1. Buka `/e/<slug>/gallery`.
2. Melihat grid photostrip terbaru dengan badge tema dan tanggal.
3. Klik foto → lightbox; navigasi dengan tombol panah/kiri-kanan, tutup dengan Escape.
4. Unduh atau buka file di tab baru.
5. Kembali ke booth untuk mengambil foto lagi.

## 8. Functional requirements

Skala prioritas: **P0** wajib untuk produksi, **P1** penting untuk pengalaman, **P2** pengembangan berikutnya.

### FR-01 — Landing & discovery

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-01.1 | Hero menampilkan value proposition dan CTA ke `/booth` | P0 | Live |
| FR-01.2 | Showcase 8 tema; klik tema membuka `/booth?theme=<id>` | P0 | Live |
| FR-01.3 | Section "Cara kerja" dan "Untuk acara" menjelaskan alur | P1 | Live |
| FR-01.4 | CTA host menuju `/host` | P0 | Live |
| FR-01.5 | Metadata SEO, Open Graph, dan manifest | P1 | Live |
| FR-01.6 | Atribusi Twemoji dan Unsplash di footer | P0 | Live |

**Acceptance criteria**

- Semua 8 tema tampil dan deep-link mempertahankan tema yang dipilih.
- Tidak ada horizontal overflow pada viewport 360–1440 px.
- Animasi dinonaktifkan saat `prefers-reduced-motion: reduce`.
- Link utama dapat diakses dengan keyboard dan memiliki label yang jelas.

### FR-02 — Booth setup

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-02.1 | Theme sheet berisi 8 tema; memilih tema mengubah seluruh UI dan filter default | P0 | Live |
| FR-02.2 | Filter sheet berisi 5 filter; filter diterapkan ke preview dan render | P0 | Live |
| FR-02.3 | Layout sheet berisi 3 layout; jumlah pose mengikuti layout | P0 | Live |
| FR-02.4 | Toggle mirror dan suara | P1 | Live |
| FR-02.5 | Start camera, ganti kamera depan/belakang, pesan error yang actionable | P0 | Live |
| FR-02.6 | Fallback upload saat kamera tidak tersedia/ditolak | P0 | Live |
| FR-02.7 | Konteks acara: nama, welcome, link galeri, lock tema/layout | P0 | Live |
| FR-02.8 | Deep-link `?theme=` dan `?layout=` dari landing | P1 | Live |

**Acceptance criteria**

- Mengganti tema/filter/layout setelah ada hasil akan menghapus hasil dan kembali ke setup.
- Pada acara dengan lock, tamu tidak dapat mengubah tema/layout terkait.
- Kamera gagal karena izin, tidak ditemukan, atau browser tidak mendukung → pesan spesifik + opsi upload.
- Kamera meminta resolusi ideal 1920×1440, aspek 4:3, tanpa audio.
- Semua sheet dapat ditutup dengan Escape dan mengembalikan scroll body.

### FR-03 — Capture kamera

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-03.1 | Countdown 3→2→1 per pose dengan tick sound | P0 | Live |
| FR-03.2 | Flash visual dan suara shutter setiap capture | P1 | Live |
| FR-03.3 | Capture di-crop tengah ke rasio 4:3 dan mirror sesuai toggle | P0 | Live |
| FR-03.4 | Jeda ±820 ms antar pose | P1 | Live |
| FR-03.5 | Sesi dapat dibatalkan; stream kamera dihentikan saat unmount | P0 | Live |
| FR-03.6 | Setelah semua pose, render otomatis ke layar review | P0 | Live |

**Acceptance criteria**

- Jumlah foto yang diambil sama dengan `LAYOUTS[layout].shots` (4 untuk strip/grid, 1 untuk single).
- Tidak ada render ganda saat pengguna menekan shutter berulang.
- Jika capture gagal, sesi kembali ke setup dan menampilkan toast error.
- Setelah sesi selesai, tidak ada track kamera yang tetap aktif.

### FR-04 — Upload foto

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-04.1 | Pilih beberapa file sekaligus untuk mengisi slot | P0 | Live |
| FR-04.2 | Isi satu slot per satu | P1 | Live |
| FR-04.3 | Normalisasi ke 1600×1200 (4:3), JPEG 0.92, crop tengah | P0 | Live |
| FR-04.4 | Hapus foto dari slot | P1 | Live |
| FR-04.5 | "Pakai foto 1 untuk semua pose" | P1 | Live |
| FR-04.6 | Validasi tipe file dan batas jumlah | P0 | Live |
| FR-04.7 | Tombol buat aktif hanya jika semua slot terisi | P0 | Live |

**Acceptance criteria**

- File non-gambar ditolak dengan pesan yang jelas.
- File berlebih diabaikan; pengguna diberi tahu bahwa hanya `shots` pertama dipakai.
- Foto yang diunggah tidak dikirim ke server; normalisasi terjadi di browser.
- Alur upload tetap berfungsi saat kamera belum/tidak aktif.

### FR-05 — Render photostrip

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-05.1 | Render 100% di browser menggunakan canvas | P0 | Live |
| FR-05.2 | Background tema: gradient paper, glow, pattern, grain | P0 | Live |
| FR-05.3 | Header: label KIRAKIRA, greeting tema, stiker | P0 | Live |
| FR-05.4 | Foto: cover crop, rounded corner, shadow, sheen, border | P0 | Live |
| FR-05.5 | Footer: nama acara/studio, badge tema, tanggal, wordmark | P0 | Live |
| FR-05.6 | Filter canvas diterapkan ke setiap foto | P1 | Live |
| FR-05.7 | Output JPEG kualitas 0.92 | P0 | Live |
| FR-05.8 | Race protection: hasil render lama tidak menimpa hasil baru | P0 | Live |

**Spesifikasi output**

| Layout | Lebar | Jumlah slot | Rasio slot | Catatan |
| --- | --- | --- | --- | --- |
| Strip | 1080 px | 4 | 4:3 | Tinggi dihitung dari 4 foto + header/footer |
| Grid | 1280 px | 4 (2×2) | 1:1 | Gap 24 px, radius 22 px |
| Single | 1440 px | 1 | 4:3 | Foto besar + header/footer |

**Acceptance criteria**

- Hasil render memuat nama acara (jika ada), tanggal format `dd/mm/yyyy`, badge tema, dan wordmark.
- Render selesai < 2 detik (p75) pada ponsel mid-range.
- Jika `CanvasRenderingContext2D.filter` tidak didukung, foto tetap dirender tanpa filter.
- Stiker yang gagal dimuat tidak menggagalkan render.
- Font fallback tersedia jika Google Fonts belum siap.

### FR-06 — Review & distribusi

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-06.1 | Pratinjau photostrip + mode zoom | P1 | Live |
| FR-06.2 | Chip meta: tema, layout, filter, ukuran file | P1 | Live |
| FR-06.3 | Unduh photostrip dengan nama file terstruktur | P0 | Live |
| FR-06.4 | Bagikan via Web Share API level 2 (files) | P1 | Live |
| FR-06.5 | Fallback ke download jika share tidak didukung/dibatalkan | P0 | Live |
| FR-06.6 | Simpan ke galeri acara + state loading/error | P0 | Live |
| FR-06.7 | Setelah tersimpan, tampilkan link ke galeri | P0 | Live |
| FR-06.8 | Ulangi sesi / ambil foto lagi | P0 | Live |

**Acceptance criteria**

- Di browser yang mendukung, share membuka share sheet dengan file gambar.
- Jika pengguna membatalkan share, tidak muncul error yang menyesatkan.
- Tombol simpan tidak bisa ditekan ganda saat upload berlangsung.
- Jika upload gagal, pengguna melihat pesan error dan bisa mencoba lagi.

### FR-07 — Tema & filter

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-07.1 | 8 tema: Aurora, Halloween, Natal, Imlek, Valentine, Ulang Tahun, Tahun Baru, Lebaran | P0 | Live |
| FR-07.2 | Tema mengubah palet, ambient, partikel, stiker, copy, dan filter default | P0 | Live |
| FR-07.3 | Tema baru dapat ditambahkan tanpa menyentuh komponen kamera | P1 | Live |
| FR-07.4 | 5 filter konsisten antara preview CSS dan render canvas | P1 | Live |

**Acceptance criteria**

- Setiap tema memiliki minimal satu stiker yang tersedia di `public/stickers/`.
- Menambah tema di `THEMES` otomatis muncul di studio dan form host.
- Tema yang tidak valid di database fallback ke Aurora.

### FR-08 — Pembuatan acara

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-08.1 | Form nama acara, welcome, tema, layout, lock, passcode | P0 | Live |
| FR-08.2 | Validasi nama 2–60 karakter, welcome ≤ 160 karakter | P0 | Live |
| FR-08.3 | Validasi passcode; development fallback `kirakii` | P0 | Live |
| FR-08.4 | Slug unik: slugify + kode acak 4 karakter | P0 | Live |
| FR-08.5 | Tampilkan QR 512 px dan link yang bisa disalin | P0 | Live |
| FR-08.6 | Tampilkan catatan setup jika Supabase belum dikonfigurasi | P0 | Live |
| FR-08.7 | Reset form untuk membuat acara lain | P1 | Live |

**Acceptance criteria**

- Passcode salah → HTTP 401 dengan pesan "Passcode salah."
- Supabase belum diset → HTTP 503 dan tombol submit disabled.
- Nama acara di luar rentang → HTTP 400.
- QR berisi URL absolut `NEXT_PUBLIC_SITE_URL`/origin saat runtime.
- Acara berhasil dibuat → menampilkan QR, link, dan tombol booth/galeri.

### FR-09 — Booth acara

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-09.1 | Route `/e/[slug]` memuat acara dari slug | P0 | Live |
| FR-09.2 | Slug tidak ditemukan → halaman 404 | P0 | Live |
| FR-09.3 | Tema/layout awal dari acara; fallback jika data tidak valid | P0 | Live |
| FR-09.4 | Lock tema/layout ditegakkan di UI | P0 | Live |
| FR-09.5 | Welcome message tampil di booth | P1 | Live |
| FR-09.6 | Nama acara tampil di header dan dirender ke photostrip | P0 | Live |
| FR-09.7 | Simpan hasil ke galeri acara | P0 | Live |

**Acceptance criteria**

- Tamu tidak perlu login untuk membuka booth acara.
- Metadata halaman memakai nama dan welcome acara.
- Acara dengan tema/layout tidak valid tetap bisa dibuka dengan nilai fallback.
- Setelah tersimpan, tamu dapat menuju galeri dari layar review.

### FR-10 — Galeri acara

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-10.1 | Route `/e/[slug]/gallery` menampilkan foto acara | P0 | Live |
| FR-10.2 | Grid masonry dengan badge tema + tanggal | P1 | Live |
| FR-10.3 | Lightbox: prev/next, Escape, klik backdrop, download, open | P1 | Live |
| FR-10.4 | Empty state dengan CTA ke booth | P1 | Live |
| FR-10.5 | Pagination cursor 24 foto per halaman | P0 | Live |
| FR-10.6 | Foto baru muncul otomatis tanpa reload | P1 | Live (polling 12 detik) |
| FR-10.7 | Moderasi/hapus foto oleh host | P0 | Live |
| FR-10.13 | Laporan foto oleh tamu | P1 | Live |
| FR-10.8 | Thumbnail untuk grid | P0 | Live |
| FR-10.9 | Pagination/infinite scroll | P1 | Live (tombol muat lebih banyak) |
| FR-10.10 | Mode slideshow layar acara | P1 | Live |
| FR-10.11 | OG image dinamis untuk link acara/galeri/foto | P1 | Live |
| FR-10.12 | Halaman permalink per foto | P1 | Live |

**Acceptance criteria**

- Acara tidak ditemukan → 404.
- Galeri kosong menampilkan pesan dan CTA.
- Lightbox dapat ditutup dengan Escape dan dinavigasi dengan panah kiri/kanan.
- Tidak ada layout shift besar saat gambar dimuat.
- Foto baru dari tamu muncul dalam ≤ 15 detik tanpa reload (polling 12 detik).
- Mode `?mode=slideshow` menampilkan layar penuh, auto-rotate 5 detik, QR booth, kontrol pause/prev/next, dan keluar kembali ke galeri.
- Grid memakai thumbnail; lightbox memakai file penuh.
- “Muat lebih banyak” mengambil foto lama dengan cursor `(created_at, id)` tanpa duplikasi atau foto terlewat.
- Link acara/galeri/foto memiliki OG image 1200×630.
- Lightbox menyediakan tautan ke halaman permalink foto.

Detail implementasi FR-10 ada di **GAL-01 s.d. GAL-07** (§13.5).

### FR-11 — API & backend

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-11.1 | `POST /api/events` membuat acara | P0 | Live |
| FR-11.2 | `POST /api/photos` mengunggah photostrip + menyimpan metadata | P0 | Live |
| FR-11.3 | Upload ke Storage lalu insert DB; rollback file jika insert gagal | P0 | Live |
| FR-11.4 | Validasi MIME, ukuran, slug, tema, layout | P0 | Live |
| FR-11.5 | Rate limit & bot protection | P0 | **Belum** |
| FR-11.6 | Endpoint hapus/moderasi foto | P0 | Live |
| FR-11.10 | Endpoint laporan foto | P1 | Live |
| FR-11.7 | Signed upload URL untuk file besar | P1 | **Belum** |
| FR-11.8 | `GET /api/photos` untuk polling galeri live + pagination cursor | P1 | Live |
| FR-11.9 | `GET /api/og` untuk OG image acara/galeri/foto | P1 | Live |

**Acceptance criteria**

- Semua route berjalan di Node runtime dan `force-dynamic`.
- Service role key tidak pernah dikirim ke client.
- File > 8 MB → HTTP 413.
- MIME selain JPEG/PNG/WebP → HTTP 415.
- Event tidak ditemukan saat upload → HTTP 404.
- Galeri di-revalidate setelah upload sukses.

Detail implementasi FR-11 ada di **TEC-01 s.d. TEC-07** (§13.5).

### FR-12 — PWA & offline

| ID | Requirement | Prioritas | Status |
| --- | --- | --- | --- |
| FR-12.1 | Manifest installable: name, start_url, standalone, scope, ikon 192/512/maskable | P1 | Live |
| FR-12.2 | Dukungan iOS: apple-touch-icon, appleWebApp, status bar, format detection | P1 | Live |
| FR-12.3 | Service worker terdaftar di production | P0 | Live |
| FR-12.4 | Cache app shell landing + studio + aset statis | P1 | Live |
| FR-12.5 | Fallback offline mandiri untuk halaman yang belum tersimpan | P1 | Live |
| FR-12.6 | Install prompt Android + instruksi Add to Home Screen iOS | P1 | Live |
| FR-12.7 | Antrean upload galeri saat offline | P2 | **Belum** |
| FR-12.8 | Versioning cache + hapus cache lama saat SW update | P1 | Live |

**Acceptance criteria**

- Manifest dapat dibaca dan ikon 192/512 tersedia.
- Service worker aktif setelah kunjungan production pertama.
- Reload landing dan `/booth` saat offline tetap menampilkan UI dari cache.
- Halaman yang belum tersimpan menampilkan fallback offline yang terbaca.
- Request API tidak di-cache.
- Install prompt tidak muncul saat aplikasi sudah standalone; dismiss bertahan 30 hari.
- iOS menampilkan instruksi Share → Add to Home Screen.
- Service worker tidak mendaftar di development.

## 9. Business rules & validasi

| Aturan | Nilai | Lokasi |
| --- | --- | --- |
| Nama acara | 2–60 karakter, trimmed | `app/api/events/route.ts` |
| Welcome | ≤ 160 karakter, optional | `app/api/events/route.ts` |
| Tema | Harus salah satu `THEME_IDS` | `lib/themes.ts` |
| Layout | Harus salah satu `LAYOUT_IDS` | `lib/themes.ts` |
| Passcode | Sama persis dengan `HOST_PASSCODE`; dev fallback `kirakii` | `app/api/events/route.ts` |
| Slug | `slugify(name)` + `-` + 4 karakter acak; retry maks. 4× | `app/api/events/route.ts` |
| Upload maks. | 8 MB | `app/api/photos/route.ts` |
| MIME upload | `image/jpeg`, `image/png`, `image/webp` | `app/api/photos/route.ts` |
| Path storage | `<event_id>/<uuid>.<ext>` | `app/api/photos/route.ts` |
| Galeri | 80 foto terbaru, urut `created_at desc` | `lib/events.ts` |
| Normalisasi upload | 1600×1200, crop tengah, JPEG 0.92 | `components/booth/Booth.tsx` |
| Render output | JPEG 0.92, lebar 1080–1440 px | `lib/render-strip.ts` |
| Lock tema/layout | UI tidak mengizinkan perubahan; bukan otorisasi server | `components/booth/Booth.tsx` |

## 10. Non-functional requirements

### NFR-01 — Performance

| Target | Nilai |
| --- | --- |
| Landing LCP (mobile) | ≤ 2.5 s p75 |
| Render photostrip | ≤ 2 s p75 di ponsel mid-range |
| Galeri LCP | ≤ 2.5 s p75 setelah thumbnail |
| Interaksi countdown/shutter | Tidak ada jank > 100 ms |
| Bundle awal | Pantau dan jaga agar tidak membengkak; code-split komponen berat bila perlu |

**Current state:** render client-side cepat; galeri memakai thumbnail WebP 480 px dan pagination 24 foto, tetapi backfill foto lama dan instrumentasi performance belum ada.

### NFR-02 — Kompatibilitas

- Browser modern: Chrome/Edge, Safari, Firefox versi terkini (desktop & mobile).
- Kamera membutuhkan HTTPS atau `localhost`.
- Web Share API hanya di browser yang mendukung; fallback download wajib bekerja.
- `CanvasRenderingContext2D.filter` opsional; render tanpa filter harus tetap berhasil.
- PWA installable di Chromium dan iOS Add to Home Screen; offline shell landing/studio tersedia.
- Antrean upload offline belum tersedia.

### NFR-03 — Aksesibilitas

- Semua tombol memiliki label/`aria-label`; kontrol form memiliki `<label>`.
- Navigasi keyboard untuk sheet, lightbox, dan tombol utama.
- Fokus terlihat jelas.
- `prefers-reduced-motion` menonaktifkan animasi.
- **Known gaps:** focus trap di lightbox/sheet belum ada; audit screen reader belum dilakukan.

### NFR-04 — Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` hanya di server; tidak pernah `NEXT_PUBLIC_`.
- RLS aktif tanpa policy publik; akses hanya lewat service role.
- Validasi input di API; ukuran dan MIME file dibatasi.
- Moderasi memakai header `x-host-passcode` dan `timingSafeEqual`; tidak ada passcode di URL.
- **Gaps:** belum ada rate limit, Turnstile, CSP/security headers, atau auth host.
- `HOST_PASSCODE` adalah passcode global, bukan sistem autentikasi.

### NFR-05 — Privasi

- Foto hanya dikirim ke server jika tamu menekan **Simpan ke galeri**.
- Upload anonim; tidak ada nama/email tamu.
- Bucket `photobooth` public-read; path UUID tidak mudah ditebak tetapi bukan jaminan privasi.
- **Target:** opsi galeri privat/PIN, signed URL, dan kebijakan retensi/penghapusan.

### NFR-06 — Reliabilitas

- Tanpa Supabase: studio, tema, render, download, share tetap berfungsi.
- Supabase down: event creation/upload menampilkan error yang bisa dipahami.
- Render gagal: pengguna kembali ke setup tanpa kehilangan kamera.
- Offline: landing dan `/booth` dilayani dari cache; halaman lain memakai fallback offline.
- **Target:** retry upload, antrean upload offline, monitoring error.

### NFR-07 — SEO & sharing

- Metadata per halaman acara/galeri.
- `metadataBase` memakai `NEXT_PUBLIC_SITE_URL`.
- OG image dinamis untuk acara, galeri, dan foto sudah live.
- **Target:** canonical URL dan sitemap.

### NFR-08 — Observability

- Saat ini hanya `console.error` di server.
- **Target:** error tracking (Sentry), analytics produk, funnel kamera → render → share/save.

### NFR-09 — Maintainability

- TypeScript strict; `npm run typecheck` tersedia.
- **Gaps:** belum ada lint script, unit test, E2E test, atau CI.
- Tipe Supabase masih manual (`lib/types.ts`) dan di-cast; target generate tipe dari schema.

### NFR-10 — Biaya & skalabilitas

- Supabase Storage menampung file photostrip; belum ada cleanup.
- Vercel serverless body limit ±4.5 MB; route menerima 8 MB.
- **Target:** lifecycle policy, kuota per acara, cleanup acara kedaluwarsa.

### NFR-11 — Lokalisasi

- Bahasa utama: Indonesia (`lang="id"`).
- Copy masih hardcoded.
- **Target:** extract string + dukungan EN.

### NFR-12 — Legal & lisensi

- Twemoji CC-BY 4.0; atribusi di footer dan `public/stickers/LICENSE.md`.
- Foto demo Unsplash; atribusi di README.
- **Target:** halaman Privacy Policy & Terms sebelum peluncuran komersial.

## 11. Data model & API contract

### 11.1 Entity relationship

```
events (1) ──── (N) photos (1) ──── (N) photo_reports
   │
   └── storage/photobooth/<event_id>/<uuid>.<ext>
```

### 11.2 Tabel `events`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| `id` | uuid | PK, default `gen_random_uuid()` | ID acara |
| `slug` | text | unique, not null | Slug publik |
| `name` | text | not null | Nama acara |
| `welcome` | text | nullable | Pesan sambutan |
| `theme` | text | not null, default `aurora` | Tema awal |
| `layout` | text | not null, default `strip` | Layout awal |
| `lock_theme` | boolean | not null, default false | Kunci tema |
| `lock_layout` | boolean | not null, default false | Kunci layout |
| `created_at` | timestamptz | not null, default `now()` | Waktu dibuat |

Index: `events_slug_idx (slug)`.

### 11.3 Tabel `photos`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| `id` | uuid | PK, default `gen_random_uuid()` | ID foto |
| `event_id` | uuid | FK `events(id)` on delete cascade | Pemilik acara |
| `path` | text | not null | Path file penuh di Storage |
| `thumb_path` | text | nullable | Path thumbnail WebP 480 px |
| `theme` | text | nullable | Tema saat render |
| `layout` | text | nullable | Layout saat render |
| `hidden_at` | timestamptz | nullable | Diisi host untuk menyembunyikan foto |
| `created_at` | timestamptz | not null, default `now()` | Waktu upload |

Index: `photos_event_idx (event_id, created_at desc)` dan partial index `photos_visible_idx` untuk `hidden_at is null`.

### 11.3b Tabel `photo_reports`

| Kolom | Tipe | Constraint | Keterangan |
| --- | --- | --- | --- |
| `id` | uuid | PK, default `gen_random_uuid()` | ID laporan |
| `photo_id` | uuid | FK `photos(id)` on delete cascade | Foto yang dilaporkan |
| `reason` | text | not null, default `user_report` | Alasan/label laporan |
| `created_at` | timestamptz | not null, default `now()` | Waktu laporan |

Index: `photo_reports_photo_idx (photo_id, created_at desc)`. RLS aktif tanpa policy publik.

### 11.4 Storage

- Bucket: `photobooth`, public-read.
- Batas file: 8 MB.
- MIME: `image/jpeg`, `image/png`, `image/webp`.
- Cache control: 1 tahun.
- Nama file UUID; tidak ada nama asli pengguna.
- Thumbnail disimpan di `<event_id>/thumbs/<uuid>.webp` (lebar 480 px, WebP kualitas 78). Foto lama tanpa thumbnail tetap memakai file penuh.

### 11.5 API — `POST /api/events`

**Request**

```json
{
  "name": "Imlek Keluarga 2027",
  "welcome": "Selamat datang! Pilih pose favoritmu.",
  "theme": "imlek",
  "layout": "strip",
  "lockTheme": true,
  "lockLayout": true,
  "passcode": "••••••"
}
```

**Response 201**

```json
{
  "event": {
    "id": "uuid",
    "slug": "imlek-keluarga-2027-a1b2",
    "name": "Imlek Keluarga 2027",
    "welcome": "Selamat datang! Pilih pose favoritmu.",
    "theme": "imlek",
    "layout": "strip",
    "lock_theme": true,
    "lock_layout": true,
    "created_at": "2026-11-30T04:00:00.000Z"
  }
}
```

**Error**

| Status | Kondisi |
| --- | --- |
| 400 | JSON invalid, nama/welcome tidak valid, tema/layout invalid |
| 401 | Passcode salah |
| 503 | Supabase belum dikonfigurasi / `HOST_PASSCODE` belum diatur |
| 500 | Gagal menyimpan acara |

### 11.6 API — `POST /api/photos`

**Request:** `multipart/form-data`

| Field | Tipe | Wajib | Keterangan |
| --- | --- | --- | --- |
| `file` | File | Ya | Photostrip JPEG/PNG/WebP |
| `eventSlug` | text | Ya | Slug acara |
| `theme` | text | Ya | ThemeId valid |
| `layout` | text | Ya | LayoutId valid |

**Response 201**

```json
{
  "photo": {
    "id": "uuid",
    "url": "https://<project>.supabase.co/storage/v1/object/public/photobooth/<event_id>/<uuid>.jpg",
    "thumbUrl": "https://<project>.supabase.co/storage/v1/object/public/photobooth/<event_id>/thumbs/<uuid>.webp"
  }
}
```

**Error**

| Status | Kondisi |
| --- | --- |
| 400 | FormData invalid, file tidak ada, eventSlug kosong, tema/layout invalid |
| 404 | Acara tidak ditemukan |
| 413 | File > 8 MB |
| 415 | MIME tidak didukung |
| 503 | Supabase belum dikonfigurasi |
| 500 | Upload Storage atau insert DB gagal |

### 11.7 API — `GET /api/photos`

Endpoint polling galeri live dan pagination. Hanya mengembalikan metadata foto, bukan file gambar.

**Query**

| Parameter | Wajib | Keterangan |
| --- | --- | --- |
| `eventSlug` | Ya | Slug acara |
| `after` | Tidak | Cursor ISO timestamp untuk foto yang lebih baru (polling) |
| `before` | Tidak | Cursor ISO timestamp foto tertua yang sudah dimuat (pagination) |
| `beforeId` | Jika `before` | UUID foto pada timestamp tersebut |
| `limit` | Tidak | 1–60, default 24 |

**Response 200**

```json
{
  "photos": [
    {
      "id": "uuid",
      "url": "https://<project>.supabase.co/storage/v1/object/public/photobooth/<event_id>/<uuid>.jpg",
      "thumb_url": "https://<project>.supabase.co/storage/v1/object/public/photobooth/<event_id>/thumbs/<uuid>.webp",
      "theme": "aurora",
      "layout": "strip",
      "created_at": "2026-11-30T04:05:00.000Z"
    }
  ],
  "hasMore": false
}
```

**Catatan**

- Tanpa `after`/`before`: mengembalikan foto terbaru (desc) — dipakai saat galeri awal kosong.
- Dengan `after`: mengembalikan batch naik (asc) agar foto yang masuk bersamaan tidak terlewat; client memajukan cursor ke foto terbaru di batch.
- Dengan `before` + `beforeId`: mengembalikan foto yang lebih lama dengan cursor `(created_at, id)` dan `hasMore`.
- `after` dan `before` tidak boleh dikirim bersamaan.
- `Cache-Control: no-store`.
- Error: 400 slug/cursor tidak valid, 404 acara tidak ditemukan, 503 Supabase belum dikonfigurasi.
- Client polling tiap 12 detik dan berhenti saat tab tidak aktif.

### 11.8 API — `GET /api/og`

Menghasilkan OG image 1200×630 untuk preview WhatsApp/sosial.

**Query**

| Parameter | Wajib | Keterangan |
| --- | --- | --- |
| `slug` | Disarankan | Slug acara; tanpa slug memakai fallback generik |
| `type` | Tidak | `event`, `gallery`, atau `photo` (default `event`) |
| `photoId` | Jika `type=photo` | UUID foto untuk menampilkan thumbnail di OG |

**Catatan**

- Menggunakan `ImageResponse` dari `next/og`.
- Event/gallery menampilkan nama acara, jumlah photostrip, tema, dan tanggal.
- Foto menampilkan thumbnail photostrip di sisi kanan.
- `Cache-Control: public, s-maxage=60, stale-while-revalidate=300`.
- Tidak menampilkan data pribadi tamu.

### 11.9 Server-side modules

| Modul | Tanggung jawab |
| --- | --- |
| `lib/events.ts` | Query event, halaman galeri, foto tunggal, jumlah foto, moderasi, report count |
| `lib/host-auth.ts` | Validasi `x-host-passcode` secara timing-safe |
| `lib/supabase/server.ts` | Service-role client, cek konfigurasi, public URL |
| `app/api/events/route.ts` | Validasi + create event |
| `app/api/photos/route.ts` | Upload/thumbnail/polling/pagination + PATCH/DELETE moderasi |
| `app/api/photos/report/route.ts` | Laporan foto dari tamu |
| `app/api/og/route.tsx` | OG image acara/galeri/foto via `ImageResponse` |
| `app/e/[slug]/page.tsx` | Server component booth acara |
| `app/e/[slug]/gallery/page.tsx` | Server component galeri/mode host/slideshow |
| `app/e/[slug]/p/[photoId]/page.tsx` | Server component permalink foto |

### 11.10 API — moderasi & laporan

**`GET /api/photos?eventSlug=<slug>&moderate=1`**

- Header: `x-host-passcode: <HOST_PASSCODE>`.
- Mengembalikan semua foto termasuk yang `hidden_at` terisi, plus `report_count`.
- 401 jika passcode salah.

**`PATCH /api/photos`**

```json
{ "eventSlug": "acara-a1b2", "photoId": "uuid", "hidden": true }
```

- Header: `x-host-passcode`.
- Mengisi/mengosongkan `hidden_at`.
- 401 passcode salah, 404 foto/acara tidak ditemukan.

**`DELETE /api/photos`**

```json
{ "eventSlug": "acara-a1b2", "photoId": "uuid" }
```

- Header: `x-host-passcode`.
- Menghapus baris DB, file asli, dan thumbnail di Storage.
- Foto yang dihapus tidak bisa dikembalikan.

**`POST /api/photos/report`**

```json
{ "eventSlug": "acara-a1b2", "photoId": "uuid", "reason": "user_report" }
```

- Publik; tidak memerlukan passcode.
- Menyimpan laporan ke `photo_reports`.
- 404 jika foto/acara tidak ditemukan.

## 12. Analytics & metrik keberhasilan

### 12.1 North star metric

**Persentase sesi yang menghasilkan photostrip dan dibagikan/disimpan** — mengukur nilai nyata, bukan sekadar kunjungan.

### 12.2 Event taxonomy (target implementasi)

| Event | Properti | Tujuan |
| --- | --- | --- |
| `landing_view` | `referrer`, `theme` | Akuisisi |
| `booth_start` | `source` (free/event), `theme`, `layout` | Funnel awal |
| `camera_requested` | `facing` | Kesehatan kamera |
| `camera_denied` | `error_name` | Diagnosa izin |
| `capture_complete` | `shots`, `duration_ms` | Kecepatan sesi |
| `upload_normalized` | `count`, `source` | Adopsi upload |
| `render_success` | `layout`, `theme`, `duration_ms`, `bytes` | Kualitas render |
| `render_error` | `reason` | Stabilitas |
| `download` | `layout`, `theme` | Distribusi |
| `share` | `outcome` (shared/downloaded/cancelled) | Distribusi |
| `gallery_save` | `theme`, `layout`, `duration_ms` | Konversi acara |
| `gallery_save_error` | `status`, `reason` | Kesehatan upload |
| `event_create` | `theme`, `layout`, `lock_theme`, `lock_layout` | Adopsi host |
| `gallery_view` | `slug`, `photo_count` | Engagement galeri |

**Privasi analytics:** tidak mengirim isi foto, nama tamu, atau file; gunakan anonymous session ID.

### 12.3 Target metrik

| Metrik | Target awal | Baseline |
| --- | --- | --- |
| Booth completion rate | ≥ 70% | Belum diukur |
| Render success rate | ≥ 99% | Belum diukur |
| Share/download rate | ≥ 50% | Belum diukur |
| Save-to-gallery rate (acara) | ≥ 30% | Belum diukur |
| Event creation success | ≥ 95% | Belum diukur |
| Upload error rate | ≤ 2% | Belum diukur |
| Camera permission denial | ≤ 15% | Belum diukur |
| Gallery LCP (mobile) | ≤ 2.5 s | Belum diukur |

## 13. Roadmap & prioritas

### Fase 0 — MVP live (sekarang)

Sudah tersedia: studio bebas, 8 tema, 3 layout, 5 filter, kamera + upload, render, share/download, acara, galeri, Supabase.

### Fase 1 — Produksi siap (P0)

**Tujuan:** aman dan stabil untuk dipakai acara nyata.

- Rate limit + Turnstile pada create event dan upload. (`TEC-03`)
- Moderasi: hapus/sembunyikan foto + hapus file Storage + laporan tamu. (`GAL-03`) — **sudah live**.
- Thumbnail galeri (480 px) dan pagination cursor. (`GAL-04`, `GAL-05`) — **sudah live**.
- Dukungan HEIC iPhone atau panduan konversi yang jelas. (`TEC-01`)
- Signed upload URL / direct-to-Storage untuk file besar. (`TEC-02`)
- Test: unit renderer, API validation, Playwright alur upload → simpan → galeri. (`TEC-04`)
- Lint + CI (typecheck, build, test). (`TEC-04`)
- Error monitoring, security headers, CSP, dan analytics dasar. (`TEC-06`)
- Privacy policy dan terms.
- **Definition of done:** semua P0 checklist rilis terpenuhi; tidak ada known issue kritis.

### Fase 2 — Galeri live, slideshow & sharing (P1)

**Tujuan:** galeri menjadi daya tarik utama acara.

- Auto-refresh/realtime + indikator foto baru. (`GAL-01`) — **sudah live** (polling 12 detik + badge).
- Mode slideshow fullscreen untuk layar acara + QR overlay. (`GAL-02`)
- Photo permalink + OG image dinamis. (`GAL-06`, `GAL-07`) — **sudah live**.
- Event recap/montage di akhir acara. (`EVT-03`, versi awal)
- Generate tipe Supabase dan private bucket + signed URL. (`TEC-05`, `TEC-07`)
- **Definition of done:** foto baru muncul ≤ 15 detik; slideshow berjalan stabil 8 jam.

### Fase 3 — Personalisasi booth (P2)

**Tujuan:** hasil terasa milik tamu dan host.

- Retake satu pose di layar review. (`BOO-01`)
- Editor caption/nama/stiker/doodle. (`BOO-02`)
- Logo/frame custom dari host. (`BOO-03`)
- Layout baru: 3-pose, 6-grid, polaroid, film strip. (`BOO-04`)
- Timer 3/5/10 detik, jumlah pose custom, voice countdown. (`BOO-05`)
- PWA/service worker + offline shell. (`BOO-09`) — **installable & offline live**; antrean upload masih planned.
- Kiosk mode: fullscreen, attract screen, auto-reset. (`BOO-08`)
- **Definition of done:** retake tidak mengulang seluruh sesi; editor tidak memperlambat render > 500 ms.

### Fase 4 — Skala bisnis (P3)

**Tujuan:** siap untuk vendor dan banyak acara.

- Supabase Auth + dashboard host. (`EVT-01`)
- Multi-acara, edit, tutup, hapus, statistik, unduh ZIP. (`EVT-01`)
- Setting acara: buka/tutup upload, batas per tamu, wajib nama, galeri privat/PIN, retensi, cleanup. (`EVT-02`)
- Guestbook, like, komentar, photo of the night, recap montage. (`EVT-03`)
- Kirim foto via email/WhatsApp (Resend/WhatsApp API) + lead capture. (`EVT-04`)
- Tema custom & seasonal. (`EVT-05`)
- Branding/vendor, custom domain, multi-bahasa (ID/EN), white-label. (`EVT-06`)
- **Definition of done:** satu host dapat mengelola banyak acara tanpa akses database.

### Fase 5 — Eksperimen (P4)

- Background removal/replacement (MediaPipe Selfie Segmentation). (`BOO-07`)
- GIF/boomerang/video pendek. (`BOO-06`)
- AI caption/quote.
- Integrasi cetak lokal.
- **Definition of done:** setiap eksperimen punya feature flag dan fallback.

### Prioritas teknikal (urutan eksekusi yang disarankan)

1. **Keamanan & reliability:** TEC-03 (rate limit/Turnstile), TEC-04 (test/CI), TEC-06 (monitoring/CSP); moderasi sudah live.
2. **Performa & privasi galeri:** GAL-04 (pagination), GAL-05 (thumbnail), TEC-07 (private bucket), GAL-01 (live), GAL-02 (slideshow), GAL-06 (OG).
3. **Ketahanan input:** TEC-01 (HEIC), TEC-02 (signed upload), TEC-05 (Supabase types).
4. **Pengalaman tamu:** BOO-01 s.d. BOO-05 (retake, editor, logo host, layout, timer).
5. **Skala bisnis:** EVT-01 s.d. EVT-05 (auth, setting acara, guestbook, delivery, custom theme).
6. **Diferensiasi:** BOO-06 s.d. BOO-09, EVT-06.

### 13.5 Backlog terperinci

Bagian ini merinci inisiatif di §6.2 dan requirement terkait. ID dipakai sebagai acuan tiket/issue. Status default **Belum** kecuali disebutkan. Estimasi kasar untuk satu engineer: **S** < 2 hari, **M** 3–5 hari, **L** 1–2 minggu, **XL** > 2 minggu.

#### A. Galeri acara

**GAL-01 — Live gallery & badge foto baru**
`P1` · `Fase 2` · `M` · **Live** (polling 12 detik)

- **Spesifikasi:** Galeri memperbarui daftar foto tanpa reload. Tampilkan badge mis. “3 foto baru” dan tombol **Muat foto baru** yang menambahkan foto ke atas grid tanpa mengubah posisi scroll atau menutup lightbox.
- **Catatan teknis:** Mulai dengan polling 10–15 detik memakai cursor `created_at`/`id`; hentikan polling saat tab tidak aktif. Supabase Realtime bisa menjadi upgrade, tetapi membutuhkan anon key + policy `select` pada tabel `photos`, sementara arsitektur sekarang sengaja server-only. Pastikan deduplikasi berdasarkan `photo.id`.
- **Acceptance criteria:**
  - Foto baru dari tamu terdeteksi ≤ 15 detik.
  - Badge menghitung foto baru dengan benar dan reset setelah dimuat.
  - Tidak ada duplikasi, request storm, atau kehilangan posisi scroll.
  - Polling berhenti saat tab hidden dan lanjut saat visible.
  - Lightbox tetap terbuka saat foto baru masuk.

**GAL-02 — Mode slideshow untuk layar acara**
`P1` · `Fase 2` · `M` · **Live**

- **Spesifikasi:** Route `/e/[slug]/gallery?mode=slideshow` menampilkan galeri fullscreen untuk layar/TV acara. Foto berganti otomatis tiap 5 detik dengan transisi halus, overlay QR + teks “Ambil foto di sini”, dan kontrol pause/prev/next.
- **Catatan teknis:** Gunakan Fullscreen API, preload foto berikutnya, dan Wake Lock API agar layar tidak tidur. Sediakan tombol keluar yang tidak mudah tersentuh tamu. Hormati `prefers-reduced-motion` dengan transisi minimal.
- **Acceptance criteria:**
  - Berjalan stabil minimal 8 jam tanpa memory leak yang terlihat.
  - QR mengarah ke `/e/<slug>` yang benar.
  - Layout tetap baik di layar 16:9 dan portrait.
  - Auto-rotate berhenti saat tab hidden; bisa dilanjutkan manual.
  - Tidak ada navigasi UI booth yang mengganggu tampilan layar.

**GAL-03 — Moderasi host & laporan tamu**
`P0` · `Fase 1` · `L` · **Live** (passcode host)

- **Spesifikasi:** Host dapat menyembunyikan atau menghapus foto. Tamu dapat menekan **Laporkan** pada lightbox. Sediakan `DELETE /api/photos` (body `photoId`) dengan otorisasi host, dan endpoint laporan `POST /api/photos/[id]/report`.
- **Catatan teknis:** Rekomendasi: soft-delete (`hidden_at`, `hidden_by`) agar bisa dipulihkan, lalu job hard-delete menghapus objek Storage. Otorisasi memakai token host bertanda tangan (HMAC/JWT berisi `event_id` + expiry) atau header passcode untuk MVP; jangan menaruh passcode di URL. Laporan masuk ke tabel `photo_reports` dengan alasan, status, dan rate limit.
- **Acceptance criteria:**
  - Hanya host acara terkait yang bisa menghapus/menyembunyikan foto (401/403 untuk lainnya).
  - Foto yang disembunyikan tidak muncul di galeri publik.
  - Hard-delete menghapus baris DB dan objek Storage.
  - Laporan tamu tercatat, tidak membocorkan identitas pelapor, dan bisa dimoderasi host.
  - Semua aksi moderasi tercatat di audit log sederhana.

**GAL-04 — Pagination / infinite scroll**
`P0` · `Fase 1` · `M` · **Live** (tombol muat lebih banyak)

- **Spesifikasi:** Halaman awal 24 foto; tombol **Muat lebih banyak** memakai cursor. Lightbox bekerja lintas halaman yang sudah dimuat.
- **Catatan teknis:** Implementasi memakai `GET /api/photos?eventSlug=<slug>&before=<timestamp>&beforeId=<uuid>&limit=24`. Urutan stabil `(created_at desc, id desc)`; dua query dipakai agar foto dengan timestamp sama tidak terlewat. `hasMore` menentukan tombol.
- **Acceptance criteria:**
  - Semua foto acara dapat diakses, termasuk lebih dari 80.
  - Tidak ada duplikasi atau foto terlewat saat scroll.
  - Loading state, end state, dan error state jelas.
  - Halaman awal tetap cepat dan tidak memuat semua foto sekaligus.

**GAL-05 — Thumbnail galeri**
`P0` · `Fase 1` · `M` · **Live**

- **Spesifikasi:** Generate thumbnail lebar 480 px saat upload; grid memakai thumbnail, lightbox memakai file penuh. Target ukuran thumbnail ≤ 80 KB.
- **Catatan teknis:** Implementasi memakai `sharp` di route upload, resize lebar 480 px tanpa memperbesar, simpan WebP kualitas 78 di `<event_id>/thumbs/`, dan catat `thumb_path`. Fallback ke file penuh jika thumbnail tidak ada. Backfill foto lama belum tersedia.
- **Acceptance criteria:**
  - Grid tidak lagi memuat file 0.5–2 MB per foto.
  - Thumbnail dan file penuh selalu sinkron (create/delete).
  - Tidak ada layout shift berarti saat gambar dimuat.
  - Foto lama tetap tampil walau belum punya thumbnail.
  - LCP galeri mobile membaik menuju ≤ 2.5 detik.

**GAL-06 — OG image dinamis**
`P1` · `Fase 2` · `S` · **Live**

- **Spesifikasi:** Buat OG image 1200×630 untuk link acara dan galeri memakai `next/og` (`ImageResponse`). Tampilkan nama acara, tema, jumlah foto, dan wordmark KiraKira.
- **Catatan teknis:** Implementasi sebagai `opengraph-image.tsx` per route. Ambil data event + jumlah foto dengan cache. Jangan tampilkan foto tamu atau data pribadi. Jika bucket privat, OG image harus dirender dari data teks/tema, bukan URL publik.
- **Acceptance criteria:**
  - Preview WhatsApp/Facebook/X menampilkan gambar yang benar.
  - Ada fallback image default jika event tidak ditemukan.
  - Cache bekerja dan tidak membebani database per request.
  - Tidak ada PII atau foto tamu di OG image.

**GAL-07 — Photo permalink**
`P1` · `Fase 2` · `M` · **Live**

- **Spesifikasi:** Setiap foto punya halaman publik `/e/[slug]/p/[photoId]` (atau `/p/[photoId]`) dengan gambar, tema, tanggal, tombol unduh, dan tombol laporkan. Link ini bisa dibagikan langsung.
- **Catatan teknis:** Metadata OG per foto memakai thumbnail. Akses harus mengikuti aturan privasi acara. Foto yang dihapus → 404.
- **Acceptance criteria:**
  - Link foto dapat dibuka tanpa login (kecuali acara privat).
  - OG image dan metadata foto benar.
  - Foto tersembunyi/dihapus tidak dapat diakses.
  - Tombol unduh dan laporkan berfungsi.

#### B. Booth

**BOO-01 — Retake satu pose**
`P2` · `Fase 3` · `M`

- **Spesifikasi:** Di layar review, tampilkan thumbnail tiap slot (4 slot untuk strip/grid, 1 untuk single, atau sesuai layout). Tombol **Ulangi** pada satu slot memotret ulang pose tersebut (countdown tetap) atau menggantinya lewat upload, tanpa mengulang seluruh sesi. Ini menggantikan perilaku `retrySession()` yang saat ini mengulang seluruh sesi.
- **Catatan teknis:** Simpan `shots[]` dan `retakeIndex`; kamera tetap aktif atau dinyalakan ulang sesuai state. Render ulang hanya setelah slot diganti. Sediakan **Batal** untuk kembali ke hasil sebelumnya.
- **Acceptance criteria:**
  - Hanya slot yang dipilih yang berubah.
  - Pose lain tetap utuh.
  - Retake selesai tanpa memulai sesi dari awal.
  - Batal mengembalikan hasil sebelumnya.
  - Retake tersedia untuk layout 1–6 pose.

**BOO-02 — Editor photostrip**
`P2` · `Fase 3` · `XL`

- **Spesifikasi:** Editor layer di atas hasil render: teks (nama, tanggal, caption), stiker, drag/scale/rotate, warna, dan doodle. Preview WYSIWYG; undo/redo; reset.
- **Catatan teknis:** Tambah tipe `StripOverlay` (text/sticker/doodle) dan terima `overlays` di `renderStrip`. Gambar overlay setelah foto, sebelum frame/footer. Simpan posisi dalam koordinat kanvas agar konsisten di semua ukuran. Doodle memakai pointer events dan di-rasterisasi saat render.
- **Acceptance criteria:**
  - Hasil unduhan identik dengan preview (posisi, rotasi, skala, warna).
  - Bekerja dengan mouse dan touch.
  - Render ulang < 500 ms untuk edit biasa.
  - Undo/redo dan reset berfungsi.
  - Tidak ada canvas tainted; stiker tetap same-origin.
  - Teks panjang otomatis menyesuaikan area aman.

**BOO-03 — Frame/logo custom dari host**
`P2` · `Fase 3` · `L`

- **Spesifikasi:** Host mengunggah logo/monogram transparan (PNG/WebP, ≤ 2 MB) dan memilih penempatan (header/footer), skala, serta opasitas. Logo ditempel otomatis ke setiap photostrip acara.
- **Catatan teknis:** Tambah `logo_path`, `logo_placement`, `logo_scale`, `logo_opacity` pada `events`. Validasi MIME/dimensi, simpan di Storage, dan render di `renderStrip`. Fallback ke tanpa logo jika file hilang. Hanya host yang boleh mengunggah.
- **Acceptance criteria:**
  - Logo tampil di posisi yang dipilih tanpa distorsi.
  - Logo transparan tetap bersih di semua tema.
  - File hilang/gagal dimuat tidak menggagalkan render.
  - Host dapat mengganti/menghapus logo.
  - Ukuran dan format file divalidasi.

**BOO-04 — Layout baru**
`P2` · `Fase 3` · `L`

- **Spesifikasi:** Tambah layout **3-pose strip**, **6-grid**, **polaroid**, dan **film strip**. Setiap layout punya jumlah pose, rasio, dan geometri canvas sendiri.
- **Catatan teknis:** Tambah ID ke `LAYOUT_IDS`, entri `LAYOUTS` (nama, hint, shots, aspect), cabang `geometryFor` di `render-strip.ts`, ikon picker, dan penanganan slot upload/kamera. Layout lama (`strip`, `grid`, `single`) tetap dipertahankan agar foto lama dapat dirender.
- **Acceptance criteria:**
  - Semua layout tampil di studio dan form host.
  - Jumlah pose dan slot upload sesuai.
  - Hasil render tidak terpotong dan proporsional.
  - Foto lama dengan layout lama tetap dapat dibuka.
  - Ada test render untuk setiap layout.

**BOO-05 — Timer & jumlah pose**
`P2` · `Fase 3` · `M`

- **Spesifikasi:** Pilihan countdown 3/5/10 detik atau tanpa countdown; jumlah pose 3–6 untuk layout dinamis; suara hitung mundur bahasa Indonesia.
- **Catatan teknis:** Simpan preferensi per sesi (dan default per acara). Gunakan SpeechSynthesis `id-ID` dengan fallback tick WebAudio; pastikan dipicu setelah gesture pengguna. Jumlah pose harus konsisten dengan layout yang dipilih.
- **Acceptance criteria:**
  - Countdown dan jumlah pose dihormati di sesi kamera.
  - Tidak ada tumpang tindih suara/animasi.
  - Toggle suara mematikan tick dan voice.
  - Berfungsi tanpa koneksi (voice lokal).
  - Reduced motion tidak memicu animasi berlebihan.

**BOO-06 — GIF / boomerang**
`P4` · `Fase 5` · `L`

- **Spesifikasi:** Rekam 3 detik gerakan setelah pose terakhir, lalu hasilkan GIF/WebP animasi atau video pendek dengan frame tema.
- **Catatan teknis:** MediaRecorder menghasilkan WebM/MP4; GIF/WebP memerlukan encoder frame sequence. Batasi durasi/file (≤ 8 MB), sediakan fallback ke photostrip statis, dan pastikan bisa dibagikan lewat Web Share.
- **Acceptance criteria:**
  - Hasil dapat diputar di WhatsApp/Instagram/browser umum.
  - Ukuran file ≤ 8 MB.
  - Ada fallback statis jika encoding gagal.
  - Tidak mengganggu alur photostrip biasa.

**BOO-07 — Background removal/replace**
`P4` · `Fase 5` · `XL`

- **Spesifikasi:** Segmentasi orang di browser (MediaPipe Selfie Segmentation), lalu ganti latar dengan tema (aurora, salju, dsb.) atau blur. Bisa dimatikan.
- **Catatan teknis:** Jalankan client-side dengan WASM; tidak ada upload foto ke server. Sediakan mode preview dan capture-only jika perangkat lambat. Cache model; fallback ke foto asli jika model gagal dimuat.
- **Acceptance criteria:**
  - Berfungsi di ponsel mid-range (preview minimal 15 fps atau capture-only ≤ 2 detik/frame).
  - Tidak ada biaya server dan tidak ada foto terkirim.
  - Toggle on/off jelas; hasil fallback tetap bisa diunduh.
  - Tepi rambut/wajah cukup wajar untuk ukuran photostrip.

**BOO-08 — Kiosk mode**
`P2` · `Fase 3` · `L`

- **Spesifikasi:** Mode `/booth?kiosk=1` atau `/e/[slug]?kiosk=1`: fullscreen, nav disembunyikan, layar attract, auto-reset 30 detik setelah review, dan exit memakai PIN/long-press.
- **Catatan teknis:** Gunakan Fullscreen API + Wake Lock. Sembunyikan kontrol yang tidak perlu, cegah navigasi keluar, dan sediakan shortcut operator. Auto-reset harus membersihkan state, object URL, dan stream kamera.
- **Acceptance criteria:**
  - Berjalan stabil 8 jam di perangkat booth.
  - Auto-reset bekerja setelah idle 30 detik.
  - Operator bisa keluar dengan PIN/long-press.
  - Tidak ada memory leak/stream kamera yang tertinggal.
  - Tampilan tetap responsif di layar sentuh.

**BOO-09 — PWA/offline**
`P2` · `Fase 3` · `L` · **Partial** (installable + offline shell live; upload queue belum)

- **Spesifikasi:** Service worker, cache landing + studio + stiker/font, fallback offline, dan install prompt. Antrean upload ke galeri saat koneksi kembali masih planned.
- **Catatan teknis:** Cache memakai versi `kirakii-v1/v2`; landing dan `/booth` di-precache beserta aset `/_next/static`, `/demo`, dan `/stickers`. API tidak di-cache. Antrean upload nantinya memakai IndexedDB + retry saat `online`.
- **Acceptance criteria:**
  - [x] Studio dapat dibuka ulang saat offline setelah kunjungan pertama.
  - [x] Landing dan studio memakai aset yang ter-cache.
  - [x] Halaman belum tersimpan menampilkan fallback offline.
  - [x] Service worker tidak mendaftar di development.
  - [x] Install prompt Android/iOS tersedia.
  - [ ] Upload yang gagal masuk antrean dan terkirim saat online tanpa duplikasi.
  - [ ] Ada indikator status antrean dan tombol retry.
  - [ ] Menghormati batas storage perangkat.

#### C. Acara & bisnis

**EVT-01 — Akun host & dashboard**
`P3` · `Fase 4` · `XL`

- **Spesifikasi:** Supabase Auth (magic link/OAuth), dashboard `/dashboard` untuk daftar acara, edit, tutup, hapus, statistik jumlah foto, dan unduh semua foto sebagai ZIP. Ganti `HOST_PASSCODE` global secara bertahap.
- **Catatan teknis:** Tambah `owner_id` pada `events`, RLS per owner, dan policy storage. Migrasi acara lama ke owner default. ZIP dibuat server-side dengan streaming agar tidak memuat semua file ke memori.
- **Acceptance criteria:**
  - Host hanya melihat acara miliknya.
  - Session aman; logout dan refresh bekerja.
  - Edit/tutup/hapus acara berfungsi dan konsisten dengan galeri.
  - Statistik akurat (jumlah foto, tamu, waktu).
  - ZIP berisi semua foto acara dan tidak korup.
  - Passcode lama masih bisa dipakai selama masa transisi.

**EVT-02 — Setting acara, privasi & retensi**
`P3` · `Fase 4` · `L`

- **Spesifikasi:** Host dapat membuka/menutup upload, membatasi jumlah foto per tamu, mewajibkan nama tamu, mengaktifkan galeri privat/PIN, dan menetapkan tanggal kedaluwarsa.
- **Catatan teknis:** Tambah kolom `status`, `uploads_open`, `max_photos_per_guest`, `require_guest_name`, `gallery_pin_hash`, `expires_at`. Identitas tamu memakai cookie bertanda tangan; hitung upload di server. Cron Vercel/Supabase menghapus event kedaluwarsa beserta Storage.
- **Acceptance criteria:**
  - Upload ditolak (403) saat acara ditutup/kedaluwarsa.
  - Batas per tamu ditegakkan di server, bukan hanya UI.
  - PIN galeri tidak bocor di HTML/API publik.
  - Nama tamu tersimpan bila diwajibkan.
  - Cleanup menghapus DB + file dan tidak menyisakan orphan.

**EVT-03 — Guestbook & reaksi**
`P3` · `Fase 4` · `L`

- **Spesifikasi:** Like pada foto, pesan tamu, “photo of the night”, dan recap montage di akhir acara.
- **Catatan teknis:** Tabel `photo_reactions` (unik per sesi/foto) dan `guestbook_messages`; rate limit + moderasi. Recap dibuat dari foto teratas/terbaru dengan renderer canvas yang sama.
- **Acceptance criteria:**
  - Satu sesi hanya bisa like sekali per foto.
  - Pesan tampil setelah moderasi (atau langsung dengan tombol laporkan).
  - Host dapat menghapus pesan/reaksi.
  - Recap montage dapat diunduh/dibagikan.
  - Tidak ada PII berlebihan.

**EVT-04 — Kirim foto via email/WhatsApp & lead capture**
`P3` · `Fase 4` · `L`

- **Spesifikasi:** Setelah sesi, tamu dapat memasukkan email/nomor WA untuk menerima link foto. Data ini opsional dan dengan consent.
- **Catatan teknis:** Integrasi Resend (email) dan WhatsApp Cloud API. Antrean + retry; template pesan; unsubscribe; rate limit; jangan kirim file langsung—kirim link aman. Simpan lead hanya dengan opt-in.
- **Acceptance criteria:**
  - Pengiriman berhasil ≤ 1 menit pada kondisi normal.
  - Kegagalan di-retry dan tercatat.
  - Consent tersimpan; opt-out dihormati.
  - Tidak ada spam atau pengiriman tanpa izin.
  - Link mengikuti aturan privasi acara.

**EVT-05 — Tema custom & seasonal**
`P3` · `Fase 4` · `L`

- **Spesifikasi:** Theme builder untuk host: palet, stiker, greeting, dan badge. Auto-theme berdasarkan tanggal (Imlek, Lebaran, Natal, Valentine, Tahun Baru).
- **Catatan teknis:** Simpan konfigurasi tema sebagai JSON tervalidasi per acara; jangan izinkan arbitrary CSS. Cek kontras teks/latar. Theme custom hanya berlaku untuk acara tersebut dan tetap menghasilkan render canvas yang konsisten.
- **Acceptance criteria:**
  - Host dapat membuat, preview, dan menyimpan tema custom.
  - Tema muncul di booth dan hasil render.
  - Kontras teks memenuhi ambang keterbacaan.
  - Auto-theme memilih tema yang tepat berdasarkan tanggal.
  - Tema bawaan tidak berubah.

**EVT-06 — Multi-bahasa & white-label**
`P3` · `Fase 4` · `XL`

- **Spesifikasi:** Dukungan ID/EN, string terpusat, pemilih bahasa, branding/logo vendor, dan custom domain.
- **Catatan teknis:** Gunakan `next-intl` atau sejenis; ekstrak copy dari komponen; jangan hardcode. Custom domain memerlukan konfigurasi Vercel + metadata dinamis. White-label menyembunyikan brand KiraKira sesuai paket.
- **Acceptance criteria:**
  - Tidak ada string UI utama yang hardcoded.
  - Pilihan bahasa bertahan antar halaman.
  - Semua alur (booth, host, galeri) diterjemahkan.
  - Custom domain menampilkan branding yang benar.
  - SEO/metadata mengikuti locale.

#### D. Teknis

**TEC-01 — Dukungan HEIC iPhone**
`P0` · `Fase 1` · `M`

- **Spesifikasi:** Foto HEIC dari galeri iPhone dapat diunggah dan dinormalisasi seperti JPG/PNG.
- **Catatan teknis:** Deteksi MIME/ekstensi; konversi client-side dengan `heic2any`/`heic-decode` (WASM), atau server-side dengan `sharp` + libheif. Tampilkan progress; fallback pesan jika gagal. Uji dengan file HEIC asli dari beberapa versi iOS.
- **Acceptance criteria:**
  - Upload HEIC berhasil di iPhone Safari dan Chrome.
  - Hasil normalisasi 4:3 tetap benar (orientasi tidak terbalik).
  - Ada pesan jelas jika konversi gagal.
  - Waktu konversi wajar (< 3 detik untuk foto umum).
  - Tidak menambah beban server jika konversi client-side.

**TEC-02 — Signed upload / direct-to-Storage**
`P0` · `Fase 1` · `M`

- **Spesifikasi:** Upload file besar langsung ke Supabase Storage memakai signed upload URL, lalu kirim metadata ke API. Menghilangkan mismatch 8 MB route vs ±4.5 MB body limit Vercel.
- **Catatan teknis:** Server membuat signed upload URL setelah validasi event; client upload; server memverifikasi path/objek lalu insert DB. Batas 8 MB, MIME allowlist, path UUID, cleanup orphan. Fallback ke route lama untuk browser yang tidak mendukung.
- **Acceptance criteria:**
  - File hingga 8 MB berhasil diunggah tanpa 413.
  - Hanya path yang diizinkan yang bisa dipakai.
  - Metadata dan file selalu konsisten; gagal insert → file dibersihkan.
  - Ada progress/error state di UI.
  - Tidak ada service role key di client.

**TEC-03 — Rate limit + Turnstile**
`P0` · `Fase 1` · `M`

- **Spesifikasi:** Batasi create event dan upload per IP/per acara; tambahkan Cloudflare Turnstile pada form host dan upload anonim.
- **Catatan teknis:** Gunakan Upstash Ratelimit/Vercel KV dengan sliding window. Verifikasi Turnstile di server; jangan blokir pengguna sah di balik NAT secara berlebihan—kombinasikan IP + event + session. Kembalikan 429 dengan pesan yang jelas. Development allowlist.
- **Acceptance criteria:**
  - Limit berlaku di API (bukan hanya UI).
  - Request berlebih mendapat 429/403 yang jelas.
  - Turnstile diverifikasi server-side.
  - Pengguna normal tidak terganggu.
  - Ada log untuk investigasi penyalahgunaan.

**TEC-04 — Test otomatis, lint & CI**
`P0` · `Fase 1` · `M`

- **Spesifikasi:** Unit test untuk renderer/slug/validasi, E2E untuk alur upload → simpan → galeri, lint, dan CI GitHub Actions.
- **Catatan teknis:** Vitest untuk `render-strip` (geometri, filter fallback), `slugify`, validasi API. Playwright dengan fake camera (`--use-fake-device-for-media-stream`) dan Supabase test project/mocked route. Tambah script `lint` dan jalankan typecheck/build/test di CI.
- **Acceptance criteria:**
  - CI wajib hijau sebelum merge.
  - Test berjalan < 5 menit dan tidak flaky.
  - Alur kritis (upload, simpan, galeri, create event) tercakup.
  - Render setiap layout punya snapshot/assertion dimensi.
  - Lint dan typecheck berjalan di CI.

**TEC-05 — Generate tipe Supabase**
`P1` · `Fase 2` · `S`

- **Spesifikasi:** Generate tipe database dari schema dan hapus cast `as` manual.
- **Catatan teknis:** `supabase gen types typescript --project-id ... > lib/database.types.ts`; gunakan `Database` di client. Tambah pengecekan di CI agar schema drift terdeteksi.
- **Acceptance criteria:**
  - Query events/photos bertipe tanpa cast manual.
  - Typecheck menangkap kolom yang salah.
  - Tipe diperbarui saat schema berubah.
  - Tidak ada regresi runtime.

**TEC-06 — Monitoring, security headers & CSP**
`P0` · `Fase 1` · `M`

- **Spesifikasi:** Error monitoring (Sentry), analytics funnel, security headers, dan CSP.
- **Catatan teknis:** Pasang Sentry di client/server dengan sampling; tambah HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, dan CSP (mulai report-only, lalu enforce). Pastikan Supabase, Google Fonts, dan aset stiker diizinkan. Tambah dependency audit.
- **Acceptance criteria:**
  - Error client/server terlihat di dashboard dengan stack trace.
  - Funnel kamera → render → share/save terukur.
  - Header keamanan aktif di production.
  - CSP tidak memblokir fungsi inti.
  - Ada alert untuk error rate/lonjakan 5xx.

**TEC-07 — Private bucket + signed URL**
`P1` · `Fase 2` · `L`

- **Spesifikasi:** Ubah bucket `photobooth` menjadi private; galeri memakai signed URL berumur pendek. Opsional: PIN galeri untuk acara privat.
- **Catatan teknis:** Server membuat signed URL saat render galeri; jangan simpan URL permanen di DB. Thumbnail juga private. OG image dan halaman publik harus memakai endpoint yang diotorisasi. Sediakan migrasi bertahap dan fallback untuk link lama.
- **Acceptance criteria:**
  - URL publik langsung ke file mengembalikan 403.
  - Signed URL kedaluwarsa sesuai TTL.
  - Galeri, lightbox, download, dan OG tetap berfungsi.
  - Foto acara privat tidak bisa diakses tanpa izin.
  - Tidak ada service role key di client.

## 14. Risiko & mitigasi

| Risiko | Dampak | Kemungkinan | Mitigasi |
| --- | --- | --- | --- |
| Upload anonim disalahgunakan (spam/konten tidak pantas) | Tinggi | Sedang | Rate limit, Turnstile, moderasi, laporan tamu, batas per sesi |
| Bucket publik membocorkan foto | Tinggi | Rendah–Sedang | Signed URL/private bucket, PIN galeri, path UUID |
| HEIC dari iPhone gagal diproses | Sedang | Tinggi | Konversi client-side, pesan format, atau dukungan server |
| Body limit Vercel vs 8 MB | Sedang | Sedang | Direct-to-Storage signed upload; turunkan batas route |
| Kamera ditolak/tidak tersedia | Sedang | Tinggi | Upload fallback, pesan actionable, tes perangkat |
| Canvas filter tidak didukung | Rendah | Sedang | Fallback tanpa filter; deteksi fitur |
| Memori rendah saat render 4 foto | Sedang | Rendah | Batasi resolusi, lepas object URL, render bertahap |
| Supabase down saat acara | Tinggi | Rendah | Retry, antrean offline, status yang jelas; booth tetap jalan |
| Storage membengkak | Sedang | Tinggi | Cleanup event kedaluwarsa, kompresi, kuota |
| Passcode global bocor | Tinggi | Sedang | Auth host, rotasi passcode, rate limit |
| Foto yang sudah disembunyikan masih terlihat di sesi tamu yang sedang terbuka | Sedang | Sedang | Muat ulang galeri; moderasi tetap mencegah tampil di load berikutnya |
| Galeri penuh gambar besar | Sedang | Tinggi | Thumbnail, lazy loading, CDN/cache |
| Copy misleading "diperbarui otomatis" | Rendah | Tinggi | Implementasi live update atau ubah copy |
| Polling/Realtime membebani DB atau butuh RLS baru | Sedang | Sedang | Polling hemat, pause saat hidden, cursor, RLS select terbatas |
| Slideshow 8 jam bocor memori | Sedang | Sedang | Dispose image/object URL, preload terbatas, uji soak |
| Custom logo/theme disalahgunakan | Rendah | Sedang | Validasi MIME/dimensi, batas ukuran, moderasi host |
| Editor photostrip memperlambat render | Sedang | Sedang | Batasi overlay, rasterize doodle, debounce preview |
| Kiosk ditinggal tanpa pengawasan | Sedang | Sedang | PIN exit, auto-reset, wake lock, batasi navigasi |
| Service worker menyajikan cache basi | Sedang | Sedang | Versioning cache, update prompt, skipWaiting terkontrol |
| Migrasi auth/owner mengunci acara lama | Tinggi | Rendah | Backfill owner default, fallback passcode, uji migrasi |

## 15. Keputusan terbuka

| # | Pertanyaan | Dampak | Rekomendasi |
| --- | --- | --- | --- |
| Q1 | Apakah produk utama gratis untuk konsumen atau layanan berbayar untuk vendor? | Prioritas roadmap & monetisasi | Validasi lewat 10–20 acara nyata sebelum memilih |
| Q2 | Apakah galeri acara default publik atau perlu PIN? | Privasi & UX | Default publik untuk acara, opsi PIN untuk host |
| Q3 | Perlukah moderasi sebelum foto tampil? | Keamanan vs kecepatan | Post-moderation (host bisa hapus) untuk MVP |
| Q4 | Berapa lama foto disimpan? | Biaya & privasi | Usulan 90 hari setelah acara, bisa diperpanjang |
| Q5 | Apakah perlu akun host sekarang? | Kompleksitas | Tunda sampai ada kebutuhan multi-acara |
| Q6 | Prioritas bahasa Inggris? | Jangkauan | Setelah validasi pasar Indonesia |
| Q7 | Apakah perlu kiosk mode untuk booth fisik? | Fitur diferensiasi | Masukkan Fase 3 jika ada permintaan vendor |
| Q8 | Apakah upload original (bukan photostrip) diperlukan? | Storage & privasi | Tidak; simpan hasil render saja |

## 16. Kriteria rilis

### MVP saat ini (sudah terpenuhi)

- [x] Studio bebas berfungsi tanpa Supabase.
- [x] Kamera + upload + 8 tema + 3 layout + 5 filter.
- [x] Render photostrip dengan nama acara/tanggal.
- [x] Download dan share (dengan fallback).
- [x] Buat acara dengan passcode + QR.
- [x] Booth acara dengan lock tema/layout.
- [x] Simpan ke galeri + galeri publik.
- [x] RLS aktif; service role hanya di server.
- [x] `npm run typecheck` dan `npm run build` lulus.

### Gate produksi berikutnya

- [ ] Rate limit + bot protection aktif.
- [x] Moderasi foto tersedia untuk host, termasuk sembunyikan/hapus dan laporan tamu.
- [ ] Uji moderasi end-to-end dengan Supabase dan passcode production.
- [x] Pagination cursor dan thumbnail galeri (thumbnail 480 px, 24 foto per halaman).
- [ ] Backfill thumbnail untuk foto lama dan soak test galeri besar.
- [ ] HEIC iPhone atau panduan format yang jelas.
- [ ] Signed upload/direct-to-Storage untuk file hingga 8 MB.
- [ ] Error monitoring + analytics funnel.
- [ ] Test otomatis untuk render dan API.
- [ ] CI berjalan di setiap PR (lint, typecheck, build, test).
- [ ] Security headers/CSP.
- [ ] Privacy Policy & Terms.
- [ ] Live gallery + badge foto baru berjalan ≤ 15 detik.
- [x] Mode slideshow tersedia (`?mode=slideshow`) dengan auto-rotate, QR, kontrol, dan Wake Lock.
- [ ] Soak test slideshow 8 jam dan verifikasi QR di perangkat layar acara.
- [x] OG image dinamis dan halaman permalink foto tersedia.
- [ ] Verifikasi preview WhatsApp/Facebook memakai URL production.
- [ ] Keputusan private bucket + signed URL dicatat dan diuji.
- [ ] Audit fokus keyboard/lightbox (focus trap).
- [x] PWA installable: manifest, ikon, service worker, offline shell (diuji di production lokal).
- [ ] Verifikasi install prompt dan tampilan standalone di Android Chrome + iPhone Safari fisik.
- [ ] Antrean upload galeri saat offline.
- [ ] Uji perangkat: iPhone Safari, Android Chrome, desktop Chrome/Safari.
- [ ] Uji beban: 50 tamu upload bersamaan.
- [x] Implementasi live update (badge “N foto baru”, polling 12 detik).

## 17. Lampiran

### A. Daftar tema

| ID | Nama | Nuansa | Filter default |
| --- | --- | --- | --- |
| `aurora` | Aurora | Holografik signature | Glow |
| `halloween` | Halloween | Gelap, labu, bats | Film |
| `christmas` | Natal | Salju, pine, hangat | Warm |
| `imlek` | Imlek | Merah-emas, lantern | Warm |
| `valentine` | Valentine | Pink, hearts | Glow |
| `birthday` | Ulang Tahun | Confetti, ceria | Clean |
| `newyear` | Tahun Baru | Fireworks, midnight | Glow |
| `lebaran` | Lebaran | Hijau-emas, ketupat | Warm |

### B. Layout & filter

**Layout**

- `strip` — 4 pose vertikal, lebar 1080 px.
- `grid` — 4 pose 2×2, lebar 1280 px.
- `single` — 1 foto besar, lebar 1440 px.

**Filter**

- `clean` — Natural.
- `glow` — Brightness/saturasi lembut.
- `warm` — Golden/sepia.
- `film` — Kontras, saturasi turun.
- `mono` — Grayscale.

### C. Route

| Route | Jenis | Keterangan |
| --- | --- | --- |
| `/` | Static | Landing |
| `/booth` | Dynamic (searchParams) | Studio bebas |
| `/host` | Static | Form acara |
| `/e/[slug]` | Dynamic | Booth acara |
| `/e/[slug]/gallery` | Dynamic | Galeri acara |
| `/e/[slug]/gallery?mode=slideshow` | Dynamic | Slideshow layar acara |
| `/e/[slug]/p/[photoId]` | Dynamic | Permalink foto |
| `/api/events` | POST | Buat acara |
| `/api/photos` | GET / POST / PATCH / DELETE | Galeri, upload, moderasi |
| `/api/photos/report` | POST | Laporan foto dari tamu |
| `/api/og` | GET | OG image acara/galeri/foto |
| `/manifest.webmanifest` | GET | Web app manifest |
| `/sw.js` | GET | Service worker |

### D. Environment variables

| Variable | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Disarankan | URL publik untuk metadata & QR |
| `NEXT_PUBLIC_SUPABASE_URL` | Untuk acara | Project URL Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Untuk acara | Server-only |
| `HOST_PASSCODE` | Produksi | Passcode membuat acara; dev fallback `kirakii` |

### E. Peta file utama

```
app/
  page.tsx                    Landing
  booth/page.tsx              Studio bebas
  host/page.tsx               Form acara
  e/[slug]/page.tsx           Booth acara
  e/[slug]/gallery/page.tsx   Galeri
  e/[slug]/p/[photoId]/page.tsx Permalink foto
  api/events/route.ts         Create event
  api/photos/route.ts         Upload + thumbnail + polling/pagination + moderasi
  api/photos/report/route.ts  Laporan foto
  api/og/route.tsx            OG image acara/galeri/foto
  layout.tsx                  Metadata, font, manifest
  globals.css                 Design system
components/
  booth/Booth.tsx             Kamera, upload, render, review
  host/HostStudio.tsx         Form + QR
  gallery/GalleryGrid.tsx     Grid + lightbox
  gallery/GallerySlideshow.tsx Mode layar acara
  gallery/GalleryModeration.tsx Mode host
  gallery/useLiveGallery.ts   Polling foto baru
  pwa/InstallPrompt.tsx       Banner install Android/iOS
  pwa/ServiceWorkerRegister.tsx Registrasi SW production
  Ambient.tsx                 Background per tema
  ThemeArt.tsx                Artwork kartu tema
lib/
  themes.ts                   Tema, filter, layout
  render-strip.ts             Canvas renderer
  events.ts                   Query event, galeri, foto, jumlah foto, moderasi
  host-auth.ts                Validasi passcode host
  supabase/server.ts          Service-role client
  share.ts                    Web Share + fallback
  sfx.ts                      Suara WebAudio
  types.ts                    Tipe data
supabase/schema.sql           Tabel, RLS, bucket
public/sw.js                  Service worker + offline fallback
public/icons/                 Ikon PWA 192/512/maskable/apple
public/stickers/              Stiker Twemoji
```

### F. Glosarium

- **Photostrip** — hasil akhir gambar berisi beberapa pose dan bingkai tema.
- **Booth** — halaman studio kamera/upload.
- **Event** — acara yang dibuat host, memiliki slug, tema, layout, dan galeri.
- **Host** — pembuat acara.
- **Guest/Tamu** — pengguna yang membuka link acara.
- **Layout** — susunan pose pada photostrip.
- **Theme** — paket visual yang memengaruhi UI dan hasil render.
- **Filter** — efek warna yang diterapkan ke foto.
- **Lock** — pengaturan host agar tamu tidak dapat mengganti tema/layout.

---

Dokumen ini akan diperbarui setiap ada perubahan scope, keputusan produk, atau rilis signifikan. Untuk detail teknis setup dan deployment, lihat [`README.md`](README.md).

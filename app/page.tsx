import type { CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  Download,
  Palette,
  QrCode,
  Sparkles,
  Users,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { Logo } from "@/components/Logo";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { ThemeArt } from "@/components/ThemeArt";
import { HeroVisual } from "@/components/home/HeroVisual";
import { stickerUrl, themeById, themeCssVars } from "@/lib/themes";

const homeTheme = themeById("aurora");

const themeOrder = [
  "aurora",
  "halloween",
  "christmas",
  "imlek",
  "valentine",
  "birthday",
  "newyear",
  "lebaran",
] as const;

export default function HomePage() {
  return (
    <main
      className="site-shell"
      style={themeCssVars(homeTheme) as CSSProperties}
    >
      <Ambient theme={homeTheme} />
      <div className="site-content">
        <header className="site-nav glass glass--nav">
          <Link href="/" className="site-nav__brand">
            <Logo />
          </Link>
          <nav className="site-nav__links" aria-label="Navigasi utama">
            <Link href="#tema" className="site-nav__link">
              Tema
            </Link>
            <Link href="#cara-kerja" className="site-nav__link">
              Cara kerja
            </Link>
            <Link href="#acara" className="site-nav__link">
              Untuk acara
            </Link>
          </nav>
          <div className="site-nav__actions">
            <Link href="/booth" className="btn btn--primary">
              Mulai foto
              <ArrowRight />
            </Link>
          </div>
        </header>

        <section className="hero">
          <div className="container hero__grid">
            <div className="hero__copy">
              <span className="eyebrow">
                <span className="eyebrow__dot" />
                Photobooth tanpa unduh
              </span>
              <h1 className="hero__title">
                <span className="hero__title-line">Momen biasa,</span>
                <span className="hero__title-line">
                  <em>kilau</em>
                </span>
                <span className="hero__title-line">luar biasa.</span>
              </h1>
              <p className="hero__sub">
                Pilih tema, berpose, dan bawa pulang photostrip yang siap
                dipamerkan. Semua langsung di browser — tanpa aplikasi, tanpa
                ribet.
              </p>
              <div className="hero__actions">
                <Link href="/booth" className="btn btn--primary btn--lg">
                  Mulai photobooth
                  <ArrowRight />
                </Link>
                <Link href="#tema" className="btn btn--ghost btn--lg">
                  <Palette />
                  Lihat tema
                </Link>
              </div>
              <div className="hero__meta">
                <span>Gratis dicoba</span>
                <span className="hero__meta-dot" />
                <span>Tanpa aplikasi</span>
                <span className="hero__meta-dot" />
                <span>Langsung di browser</span>
              </div>
            </div>
            <HeroVisual />
          </div>
        </section>

        <section className="section" id="tema">
          <div className="container">
            <div className="section-head">
              <div className="section-head__copy">
                <span className="eyebrow">
                  <Sparkles />
                  8 suasana
                </span>
                <h2 className="section-title">
                  Ganti suasana,
                  <br />
                  bukan <em>aplikasi.</em>
                </h2>
              </div>
              <p className="section-copy">
                Setiap tema punya palet warna, stiker, bingkai, dan bingkai
                photostrip sendiri. Pilih satu untuk acaramu, atau biarkan tamu
                memilih semuanya.
              </p>
            </div>

            <div className="theme-grid">
              {themeOrder.map((id) => {
                const theme = themeById(id);
                return (
                  <Link
                    key={theme.id}
                    href={`/booth?theme=${theme.id}`}
                    className={`theme-card glass glass--interactive theme-card--${theme.id}`}
                    style={themeCssVars(theme) as CSSProperties}
                  >
                    <div className="theme-card__art">
                      <ThemeArt theme={theme} />
                    </div>
                    <div className="theme-card__meta">
                      <div>
                        <h3 className="theme-card__name">{theme.name}</h3>
                        <p className="theme-card__subtitle">{theme.subtitle}</p>
                      </div>
                      <span className="theme-card__arrow">
                        <ArrowUpRight />
                      </span>
                    </div>
                  </Link>
                );
              })}

              <Link href="/host" className="theme-cta glass glass--interactive">
                <span className="theme-cta__glow" aria-hidden="true" />
                <span className="theme-cta__sticker theme-cta__sticker--1" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerUrl("2728")} alt="" />
                </span>
                <span className="theme-cta__sticker theme-cta__sticker--2" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerUrl("1f9e7")} alt="" />
                </span>
                <div className="theme-cta__body">
                  <span className="eyebrow">
                    <Users />
                    Untuk acara
                  </span>
                  <h3 className="theme-cta__title">
                    Bikin suasana
                    <br />
                    <em>versimu sendiri.</em>
                  </h3>
                  <p className="theme-cta__copy">
                    Pilih tema, kunci layout, dan bagikan satu QR ke semua tamu.
                  </p>
                  <span className="btn btn--ghost btn--sm">
                    Buat acara
                    <ArrowRight />
                  </span>
                </div>
              </Link>
            </div>
          </div>
        </section>

        <section className="section" id="cara-kerja">
          <div className="container">
            <div className="section-head">
              <div className="section-head__copy">
                <span className="eyebrow">
                  <Camera />
                  Semudah tiga pose
                </span>
                <h2 className="section-title">
                  Dari kamera
                  <br />
                  ke <em>kenangan.</em>
                </h2>
              </div>
              <p className="section-copy">
                Tidak perlu instalasi, tidak perlu login untuk mulai. Buka,
                izinkan kamera, dan biarkan momen berjalan.
              </p>
            </div>

            <div className="steps">
              <article className="step glass">
                <span className="step__num">01</span>
                <span className="step__icon">
                  <Palette />
                </span>
                <div>
                  <h3 className="step__title">Pilih suasana</h3>
                  <p className="step__copy">
                    Halloween, Natal, Imlek, Valentine, ulang tahun, tahun baru,
                    atau signature Aurora. Pilih tema, dan seluruh booth berubah
                    warna.
                  </p>
                </div>
              </article>
              <article className="step glass">
                <span className="step__num">02</span>
                <span className="step__icon">
                  <Camera />
                </span>
                <div>
                  <h3 className="step__title">Bersiap, 3... 2... 1...</h3>
                  <p className="step__copy">
                    Kamera mengambil empat pose berurutan dengan countdown,
                    flash, dan suara shutter. Mirror bisa dimatikan kalau kamu
                    mau.
                  </p>
                </div>
              </article>
              <article className="step glass">
                <span className="step__num">03</span>
                <span className="step__icon">
                  <Download />
                </span>
                <div>
                  <h3 className="step__title">Bawa pulang kilaunya</h3>
                  <p className="step__copy">
                    Photostrip langsung jadi. Unduh, bagikan ke teman, atau
                    simpan ke galeri acara supaya semua tamu bisa melihat.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section section--tight" id="acara">
          <div className="container">
            <div className="event-panel glass">
              <div>
                <span className="eyebrow event-panel__eyebrow">
                  <Users />
                  Untuk acara
                </span>
                <h2 className="event-panel__title">
                  Satu link untuk <em>semua tamu.</em>
                </h2>
                <p className="event-panel__copy">
                  Buat acara, pilih tema, lalu bagikan link atau QR. Tamu
                  langsung bisa foto dari HP masing-masing — tanpa install, tanpa
                  antre di depan laptop.
                </p>
                <ul className="event-benefits">
                  <li className="event-benefit">
                    <span className="event-benefit__check">
                      <Check />
                    </span>
                    Tema acara bisa dikunci, atau dibebaskan ke tamu
                  </li>
                  <li className="event-benefit">
                    <span className="event-benefit__check">
                      <Check />
                    </span>
                    Semua photostrip masuk ke galeri acara yang sama
                  </li>
                  <li className="event-benefit">
                    <span className="event-benefit__check">
                      <Check />
                    </span>
                    QR code siap tempel di meja atau undangan
                  </li>
                </ul>
                <Link href="/host" className="btn btn--primary">
                  <Sparkles />
                  Buat acara
                  <ArrowRight />
                </Link>
              </div>

              <div className="event-panel__aside" aria-hidden="true">
                <div className="event-panel__float event-panel__float--1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerUrl("1f3ee")} alt="" />
                  Tema Imlek aktif
                </div>
                <div className="ticket">
                  <div className="ticket__top">
                    <span className="ticket__theme">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={stickerUrl("1f3ee")} alt="" />
                      Imlek Keluarga
                    </span>
                    <span className="ticket__badge">Live</span>
                  </div>
                  <div className="ticket__body">
                    <div>
                      <p className="ticket__name">Gong Xi Fa Cai</p>
                      <p className="ticket__meta">
                        Sabtu, 21 Februari
                        <br />
                        Rumah Oma · 18.00
                      </p>
                    </div>
                    <div className="ticket__fake-qr">
                      {Array.from({ length: 49 }).map((_, index) => (
                        <span key={index} />
                      ))}
                    </div>
                  </div>
                  <div className="ticket__foot">
                    <span>Scan · kirakii</span>
                    <span>No. 001</span>
                  </div>
                </div>
                <div className="event-panel__float event-panel__float--2">
                  <QrCode size={14} />
                  12 tamu sudah foto
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <div className="final-cta glass">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="final-cta__sticker final-cta__sticker--1"
                src={stickerUrl("2728")}
                alt=""
                aria-hidden="true"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="final-cta__sticker final-cta__sticker--2"
                src={stickerUrl("1f496")}
                alt=""
                aria-hidden="true"
              />
              <span className="eyebrow">
                <span className="eyebrow__dot" />
                Siap, kamera, kilau
              </span>
              <h2 className="final-cta__title">
                Satu klik. Empat pose.
                <br />
                <em>Selamanya berkilau.</em>
              </h2>
              <div className="final-cta__actions">
                <Link href="/booth" className="btn btn--primary btn--lg">
                  Mulai photobooth
                  <ArrowRight />
                </Link>
                <Link href="/host" className="btn btn--ghost btn--lg">
                  <Users />
                  Buat acara
                </Link>
              </div>
            </div>
          </div>
        </section>

        <footer className="site-footer">
          <div className="container">
            <div className="footer__grid">
              <div className="footer__brand">
                <Logo />
                <p className="footer__tagline">
                  Photobooth kecil dengan kilau besar. Dibuat untuk momen yang
                  ingin kamu simpan sedikit lebih lama.
                </p>
              </div>
              <nav className="footer__links" aria-label="Tautan footer">
                <Link href="/booth">Mulai foto</Link>
                <Link href="/host">Buat acara</Link>
                <Link href="#tema">Tema</Link>
                <Link href="#cara-kerja">Cara kerja</Link>
                <Link href="https://github.com/PieByter/photobooth">
                  GitHub
                </Link>
              </nav>
            </div>
            <div className="footer__legal">
              <span>© 2026 KiraKira Photobooth. Dibuat dengan kilau.</span>
              <span>
                Stiker oleh{" "}
                <a href="https://github.com/jdecked/twemoji">Twemoji</a>{" "}
                (CC-BY 4.0) · Foto demo oleh{" "}
                <a href="https://unsplash.com">Unsplash</a> · Next.js,
                Supabase, Vercel.
              </span>
            </div>
          </div>
        </footer>
        <InstallPrompt />
      </div>
    </main>
  );
}

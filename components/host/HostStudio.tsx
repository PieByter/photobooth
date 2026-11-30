"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowRight,
  Check,
  Copy,
  GalleryVerticalEnd,
  ImageIcon,
  LayoutGrid,
  Loader2,
  Lock,
  QrCode,
  RectangleHorizontal,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";

import { ThemeArt } from "@/components/ThemeArt";
import {
  LAYOUTS,
  THEMES,
  themeById,
  themeCssVars,
  type LayoutId,
  type ThemeId,
} from "@/lib/themes";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

type CreatedEvent = {
  slug: string;
  name: string;
  theme: ThemeId;
  layout: LayoutId;
};

type EventResponse = {
  event?: {
    id: string;
    slug: string;
    name: string;
    theme: ThemeId;
    layout: LayoutId;
  };
  error?: string;
};

const layoutIcons: Record<LayoutId, typeof GalleryVerticalEnd> = {
  strip: GalleryVerticalEnd,
  grid: LayoutGrid,
  single: RectangleHorizontal,
};

export function HostStudio({
  configured,
  devPasscodeHint,
}: {
  configured: boolean;
  devPasscodeHint: boolean;
}) {
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("");
  const [themeId, setThemeId] = useState<ThemeId>("aurora");
  const [layout, setLayout] = useState<LayoutId>("strip");
  const [lockTheme, setLockTheme] = useState(false);
  const [lockLayout, setLockLayout] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedEvent | null>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [qr, setQr] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const theme = themeById(themeId);
  const style = themeCssVars(theme) as CSSProperties;

  useEffect(() => {
    if (!created) {
      setQr(null);
      setShareUrl("");
      return;
    }
    let cancelled = false;
    const url = `${window.location.origin}/e/${created.slug}`;
    setShareUrl(url);
    setQr(null);
    setQrError(false);
    QRCode.toDataURL(url, {
      width: 512,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#090b12", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (!cancelled) setQr(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [created]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  async function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          welcome,
          theme: themeId,
          layout,
          lockTheme,
          lockLayout,
          passcode,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as EventResponse;
      if (!response.ok || !payload.event) {
        throw new Error(payload.error ?? "Gagal membuat acara.");
      }
      setCreated({
        slug: payload.event.slug,
        name: payload.event.name,
        theme: payload.event.theme,
        layout: payload.event.layout,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Gagal membuat acara.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Tidak bisa menyalin otomatis. Salin link manual, ya.");
    }
  }

  function resetForm() {
    setCreated(null);
    setCopied(false);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (created) {
    const createdTheme = themeById(created.theme);
    return (
      <div
        className="host-layout"
        style={themeCssVars(createdTheme) as CSSProperties}
      >
        <div className="success-card glass">
          <span className="success-card__badge">
            <Check />
            Acara siap
          </span>
          <h2 className="success-card__title">
            {created.name} sudah bisa dipakai.
          </h2>
          <p className="success-card__copy">
            Bagikan link atau tunjukkan QR ini ke tamu. Mereka bisa langsung
            foto dari HP — tanpa install apa pun.
          </p>

          <div className="qr-card">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code untuk ${created.name}`} />
            ) : qrError ? (
              <p style={{ color: "#0a0c12", fontSize: "0.75rem" }}>
                QR gagal dibuat. Gunakan link di bawah.
              </p>
            ) : (
              <span className="spinner" style={{ margin: 38 }} />
            )}
          </div>

          <div className="share-link">
            <input readOnly value={shareUrl} aria-label="Link acara" />
            <button
              type="button"
              onClick={() => void copyLink()}
              aria-label={copied ? "Link tersalin" : "Salin link"}
            >
              {copied ? <Check /> : <Copy />}
            </button>
          </div>

          <div className="success-card__actions">
            <Link href={`/e/${created.slug}`} className="btn btn--primary">
              Buka booth
              <ArrowRight />
            </Link>
            <Link
              href={`/e/${created.slug}/gallery`}
              className="btn btn--ghost"
            >
              <GalleryVerticalEnd />
              Galeri
            </Link>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              marginTop: 18,
            }}
          >
            <span className="review__chip">
              <ImageIcon />
              {createdTheme.name}
            </span>
            <span className="review__chip">{LAYOUTS[created.layout].name}</span>
            {lockTheme && (
              <span className="review__chip">
                <Lock />
                Tema dikunci
              </span>
            )}
          </div>

          <button
            type="button"
            className="upload-link"
            style={{ marginTop: 20 }}
            onClick={resetForm}
          >
            <Sparkles />
            Buat acara lain
          </button>
        </div>

        <aside className="host-side">
          <div className="host-preview glass">
            <span className="host-preview__label">Pratinjau acara</span>
            <div className="host-preview__card">
              <div className="host-preview__art">
                <ThemeArt theme={createdTheme} />
              </div>
              <div>
                <div className="host-preview__name">{created.name}</div>
                <div className="host-preview__meta">
                  {createdTheme.name} · {LAYOUTS[created.layout].name}
                </div>
              </div>
            </div>
          </div>
          <div className="host-info glass">
            <h2 className="host-info__title">Siap dibagikan</h2>
            <p className="host-info__copy">
              Link ini bisa dibuka di HP mana pun. Galeri acara akan otomatis
              terisi saat tamu menekan simpan.
            </p>
            <ul className="host-info__list">
              <li className="host-info__item">
                <QrCode />
                Cetak QR atau taruh di layar dekat meja photobooth.
              </li>
              <li className="host-info__item">
                <ImageIcon />
                Semua tamu melihat galeri yang sama.
              </li>
              <li className="host-info__item">
                <Lock />
                Tema dan layout bisa dikunci supaya seragam.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    );
  }

  return (
    <div className="host-layout">
      <form
        className="host-form glass"
        style={style}
        onSubmit={(formEvent) => void handleSubmit(formEvent)}
      >
        {!configured && (
          <div className="setup-note">
            <TriangleAlert />
            <div>
              Supabase belum tersambung. Isi{" "}
              <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> di <code>.env.local</code>,
              lalu jalankan <code>supabase/schema.sql</code> di SQL Editor.
            </div>
          </div>
        )}

        <div className="host-form__section">
          <h2 className="form-section-title">Detail acara</h2>
          <div className="field">
            <label className="field__label" htmlFor="event-name">
              Nama acara
              <span className="field__hint">{name.length}/60</span>
            </label>
            <input
              id="event-name"
              className="input"
              value={name}
              onChange={(changeEvent) => setName(changeEvent.target.value)}
              placeholder="Mis. Imlek Keluarga 2027"
              maxLength={60}
              required
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="event-welcome">
              Pesan sambutan
              <span className="field__hint">Opsional</span>
            </label>
            <textarea
              id="event-welcome"
              className="textarea"
              value={welcome}
              onChange={(changeEvent) => setWelcome(changeEvent.target.value)}
              placeholder="Selamat datang! Pilih pose favoritmu, ya."
              maxLength={160}
            />
          </div>
        </div>

        <div className="host-form__section">
          <h2 className="form-section-title">Suasana</h2>
          <div className="host-theme-grid" role="radiogroup" aria-label="Tema acara">
            {THEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn("host-theme", item.id === themeId && "is-active")}
                onClick={() => {
                  setThemeId(item.id);
                }}
                aria-pressed={item.id === themeId}
                aria-label={`Tema ${item.name}`}
              >
                <span className="host-theme__art">
                  <ThemeArt theme={item} />
                </span>
                <span className="host-theme__name">{item.name}</span>
              </button>
            ))}
          </div>

          <div className="field">
            <span className="field__label">Layout photostrip</span>
            <div className="layout-options" role="radiogroup" aria-label="Layout">
              {(Object.keys(LAYOUTS) as LayoutId[]).map((id) => {
                const Icon = layoutIcons[id];
                return (
                  <button
                    key={id}
                    type="button"
                    className={cn("layout-option", layout === id && "is-active")}
                    onClick={() => setLayout(id)}
                    aria-pressed={layout === id}
                  >
                    <Icon />
                    {LAYOUTS[id].name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="host-form__section">
          <h2 className="form-section-title">Kontrol tamu</h2>
          <div className="toggle-row">
            <div>
              <div className="toggle-row__label">Kunci tema</div>
              <div className="toggle-row__hint">
                Tamu tidak bisa mengganti tema acara.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={lockTheme}
              aria-label="Kunci tema"
              className={cn("switch", lockTheme && "is-on")}
              onClick={() => setLockTheme((value) => !value)}
            />
          </div>
          <div className="toggle-row">
            <div>
              <div className="toggle-row__label">Kunci layout</div>
              <div className="toggle-row__hint">
                Semua tamu memakai layout photostrip yang sama.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={lockLayout}
              aria-label="Kunci layout"
              className={cn("switch", lockLayout && "is-on")}
              onClick={() => setLockLayout((value) => !value)}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="host-passcode">
              Passcode host
              <span className="field__hint">
                {devPasscodeHint ? "Development: kirakii" : "Hanya untuk host"}
              </span>
            </label>
            <input
              id="host-passcode"
              className="input"
              type="password"
              value={passcode}
              onChange={(changeEvent) => setPasscode(changeEvent.target.value)}
              placeholder="Masukkan passcode"
              autoComplete="current-password"
              required
            />
          </div>
        </div>

        {error && (
          <div className="form-error">
            <TriangleAlert />
            {error}
          </div>
        )}

        <button
          type="submit"
          className="btn btn--primary btn--block host-form__submit"
          disabled={!configured || submitting}
        >
          {submitting ? <Loader2 className="spin" /> : <Sparkles />}
          {submitting ? "Membuat acara..." : "Buat acara"}
          {!submitting && <ArrowRight />}
        </button>
      </form>

      <aside className="host-side">
        <div className="host-preview glass" style={style}>
          <span className="host-preview__label">Pratinjau</span>
          <div className="host-preview__card">
            <div className="host-preview__art">
              <ThemeArt theme={theme} />
            </div>
            <div>
              <div className="host-preview__name">
                {name.trim() || "Nama acara kamu"}
              </div>
              <div className="host-preview__meta">
                {theme.name} · {LAYOUTS[layout].name}
                {lockTheme ? " · tema dikunci" : ""}
              </div>
            </div>
          </div>
        </div>

        <div className="host-info glass">
          <h2 className="host-info__title">Yang kamu dapat</h2>
          <p className="host-info__copy">
            Satu acara berisi booth bertema, galeri bersama, dan QR untuk tamu.
            Semua berjalan di browser.
          </p>
          <ul className="host-info__list">
            <li className="host-info__item">
              <QrCode />
              QR & link acara siap dibagikan
            </li>
            <li className="host-info__item">
              <ImageIcon />
              Galeri photostrip semua tamu
            </li>
            <li className="host-info__item">
              <Users />
              Tema dan layout bisa dikunci
            </li>
            <li className="host-info__item">
              <Lock />
              Passcode hanya untuk membuat acara
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

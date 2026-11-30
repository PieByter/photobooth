"use client";

import Link from "next/link";
import QRCode from "qrcode";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  QrCode,
  Sparkles,
} from "lucide-react";

import { Logo } from "@/components/Logo";
import {
  LAYOUTS,
  stickerUrl,
  themeById,
  themeCssVars,
  type ThemeId,
} from "@/lib/themes";
import type { GalleryPhoto } from "@/lib/types";
import { useLiveGallery } from "./useLiveGallery";

const SLIDE_INTERVAL_MS = 5_000;
const CONTROLS_HIDE_MS = 4_000;

type WakeLock = { release: () => Promise<void> };
type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLock>;
  };
};

function formatDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

export function GallerySlideshow({
  photos: initialPhotos,
  eventSlug,
  eventName,
  eventThemeId,
}: {
  photos: GalleryPhoto[];
  eventSlug: string;
  eventName: string;
  eventThemeId: ThemeId;
}) {
  const eventTheme = themeById(eventThemeId);
  const { photos, pending, mergePending } = useLiveGallery(
    initialPhotos,
    eventSlug,
  );

  const [activeId, setActiveId] = useState<string | null>(
    initialPhotos[0]?.id ?? null,
  );
  const [paused, setPaused] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [qr, setQr] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const rootRef = useRef<HTMLElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const activeIndex = activeId
    ? photos.findIndex((photo) => photo.id === activeId)
    : -1;
  const current = activeIndex >= 0 ? photos[activeIndex] : (photos[0] ?? null);
  const currentTheme = current ? themeById(current.theme) : eventTheme;
  const currentIndex = current
    ? photos.findIndex((photo) => photo.id === current.id)
    : -1;

  // Foto baru dari polling langsung masuk ke rotasi.
  useEffect(() => {
    if (pending.length > 0) mergePending();
  }, [pending.length, mergePending]);

  useEffect(() => {
    if (photos.length === 0) {
      if (activeId) setActiveId(null);
      return;
    }
    if (!activeId || !photos.some((photo) => photo.id === activeId)) {
      setActiveId(photos[0].id);
    }
  }, [activeId, photos]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (paused || photos.length <= 1) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setActiveId((active) => {
        const index = active
          ? photos.findIndex((photo) => photo.id === active)
          : -1;
        if (index < 0) return photos[0]?.id ?? active;
        return photos[(index + 1) % photos.length].id;
      });
    }, SLIDE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [paused, photos]);

  useEffect(() => {
    if (photos.length < 2) return;
    const index = current
      ? photos.findIndex((photo) => photo.id === current.id)
      : 0;
    const next = photos[(index + 1) % photos.length];
    if (!next || next.id === current?.id) return;
    const image = new Image();
    image.src = next.url;
  }, [current, photos]);

  useEffect(() => {
    let cancelled = false;
    const url = `${window.location.origin}/e/${eventSlug}`;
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
        if (!cancelled) setQrFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [eventSlug]);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", onFullscreenChange);
    onFullscreenChange();
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    const nav = navigator as NavigatorWithWakeLock;
    let wakeLock: WakeLock | null = null;
    let cancelled = false;

    async function requestWakeLock() {
      if (!nav.wakeLock || document.visibilityState !== "visible") return;
      try {
        const lock = await nav.wakeLock.request("screen");
        if (cancelled) {
          void lock.release().catch(() => undefined);
          return;
        }
        wakeLock = lock;
      } catch {
        // Wake Lock tidak tersedia atau ditolak browser.
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") void requestWakeLock();
    }

    void requestWakeLock();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void wakeLock?.release().catch(() => undefined);
    };
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!pausedRef.current) setControlsVisible(false);
    }, CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => {
    revealControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [revealControls]);

  useEffect(() => {
    revealControls();
  }, [paused, revealControls]);

  const goTo = useCallback(
    (offset: number) => {
      setActiveId((active) => {
        if (photos.length === 0) return active;
        const index = active
          ? photos.findIndex((photo) => photo.id === active)
          : -1;
        const base = index < 0 ? 0 : index;
        return photos[(base + offset + photos.length) % photos.length].id;
      });
    },
    [photos],
  );

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await rootRef.current?.requestFullscreen();
      }
    } catch {
      // Browser bisa menolak fullscreen; tampilan tetap memenuhi viewport.
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input, textarea, select")) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(1);
        revealControls();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(-1);
        revealControls();
      } else if (event.key === " " || event.key.toLowerCase() === "p") {
        event.preventDefault();
        setPaused((value) => !value);
        revealControls();
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFullscreen();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [goTo, revealControls, toggleFullscreen]);

  return (
    <main
      ref={rootRef}
      className="slideshow"
      style={themeCssVars(eventTheme) as CSSProperties}
      onPointerMove={revealControls}
      onTouchStart={revealControls}
    >
      <div className="slideshow__ambient" aria-hidden="true" />
      <div className="slideshow__stage">
        {current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`${current.id}-backdrop`}
              className="slideshow__backdrop-photo"
              src={current.url}
              alt=""
              aria-hidden="true"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={current.id}
              className="slideshow__photo"
              src={current.url}
              alt={`Photostrip ${currentTheme.name} dari ${eventName}`}
            />
          </>
        ) : (
          <div className="slideshow__empty">
            <span className="slideshow__empty-icon">
              <Sparkles />
            </span>
            <p className="slideshow__eyebrow">Galeri acara</p>
            <h1 className="slideshow__empty-title">
              Photostrip pertama
              <br />
              akan muncul di sini.
            </h1>
            <p className="slideshow__empty-copy">
              Scan QR di pojok layar untuk membuka booth dan mulai berpose.
            </p>
          </div>
        )}
      </div>

      <div className="slideshow__scrim" aria-hidden="true" />

      <header
        className={`slideshow__top${controlsVisible ? "" : " is-hidden"}`}
      >
        <Logo compact />
        <span className="slideshow__event">
          <span className="live-dot" aria-hidden="true" />
          {eventName}
        </span>
      </header>

      <aside className="slideshow__qr" aria-label="QR untuk membuka booth acara">
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt={`QR untuk membuka booth ${eventName}`} />
        ) : (
          <span className="slideshow__qr-placeholder" aria-hidden="true">
            <QrCode />
          </span>
        )}
        <div className="slideshow__qr-copy">
          <strong>{qrFailed ? "Buka link booth" : "Ambil foto di sini"}</strong>
          <span>{qrFailed ? `/e/${eventSlug}` : "Scan QR · tanpa install"}</span>
        </div>
      </aside>

      <footer
        className={`slideshow__bottom${controlsVisible ? "" : " is-hidden"}`}
      >
        <div className="slideshow__meta">
          {current && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={stickerUrl(currentTheme.emoji)} alt="" />
              <span>{currentTheme.name}</span>
              <span className="slideshow__divider">·</span>
              <span>{LAYOUTS[current.layout].name}</span>
              {current.created_at && (
                <>
                  <span className="slideshow__divider">·</span>
                  <span>{formatDate(current.created_at)}</span>
                </>
              )}
              <span className="slideshow__count">
                {currentIndex + 1} / {photos.length}
              </span>
            </>
          )}
        </div>

        <div className="slideshow__controls">
          <button
            type="button"
            onClick={() => goTo(-1)}
            aria-label="Foto sebelumnya"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            onClick={() => setPaused((value) => !value)}
            aria-label={paused ? "Lanjutkan slideshow" : "Jeda slideshow"}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <button
            type="button"
            onClick={() => goTo(1)}
            aria-label="Foto berikutnya"
          >
            <ChevronRight />
          </button>
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={
              isFullscreen ? "Keluar dari layar penuh" : "Layar penuh"
            }
          >
            {isFullscreen ? <Minimize2 /> : <Maximize2 />}
          </button>
          <Link
            href={`/e/${eventSlug}/gallery`}
            className="slideshow__exit"
            onClick={() => {
              if (document.fullscreenElement) {
                void document.exitFullscreen().catch(() => undefined);
              }
            }}
          >
            <ArrowLeft />
            Keluar
          </Link>
        </div>
      </footer>

      <div className="slideshow__progress" aria-hidden="true">
        {current && (
          <span
            key={current.id}
            style={{ animationPlayState: paused ? "paused" : "running" }}
          />
        )}
      </div>
    </main>
  );
}

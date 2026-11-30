"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Images,
  Sparkles,
  X,
} from "lucide-react";

import { LAYOUTS, stickerUrl, themeById } from "@/lib/themes";
import type { GalleryPhoto } from "@/lib/types";

const POLL_INTERVAL_MS = 12_000;
const POLL_LIMIT = 60;

function shortDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
    }).format(new Date(value));
  } catch {
    return "";
  }
}

export function GalleryGrid({
  photos: initialPhotos,
  eventSlug,
  eventName,
}: {
  photos: GalleryPhoto[];
  eventSlug: string;
  eventName: string;
}) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [pending, setPending] = useState<GalleryPhoto[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeIndex = activeId
    ? photos.findIndex((photo) => photo.id === activeId)
    : -1;
  const active = activeIndex >= 0 ? photos[activeIndex] : null;
  const activeTheme = active ? themeById(active.theme) : null;

  const cursorRef = useRef<string | null>(initialPhotos[0]?.created_at ?? null);
  const knownIdsRef = useRef(new Set(initialPhotos.map((photo) => photo.id)));
  const photosRef = useRef(photos);
  photosRef.current = photos;

  useEffect(() => {
    knownIdsRef.current = new Set(
      [...photos, ...pending].map((photo) => photo.id),
    );
  }, [photos, pending]);

  useEffect(() => {
    if (activeId && !photos.some((photo) => photo.id === activeId)) {
      setActiveId(null);
    }
  }, [activeId, photos]);

  useEffect(() => {
    let stopped = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    let inFlight = false;

    async function poll() {
      if (stopped || inFlight) return;

      if (document.visibilityState === "visible") {
        inFlight = true;
        controller = new AbortController();
        try {
          const hadCursor = Boolean(cursorRef.current);
          const params = new URLSearchParams({
            eventSlug,
            limit: String(POLL_LIMIT),
          });
          if (cursorRef.current) params.set("after", cursorRef.current);
          const response = await fetch(`/api/photos?${params.toString()}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (response.ok) {
            const payload = (await response.json()) as {
              photos?: GalleryPhoto[];
            };
            const visibleIds = new Set(
              photosRef.current.map((photo) => photo.id),
            );
            const incoming = (payload.photos ?? []).filter(
              (photo) =>
                !knownIdsRef.current.has(photo.id) &&
                !visibleIds.has(photo.id),
            );
            if (incoming.length > 0) {
              // Tanpa cursor, API mengembalikan foto terbaru (desc).
              // Dengan cursor, API mengembalikan batch naik (asc) agar
              // foto yang datang bersamaan tidak terlewat.
              const ordered = hadCursor ? [...incoming].reverse() : incoming;
              cursorRef.current = hadCursor
                ? incoming[incoming.length - 1].created_at
                : incoming[0].created_at;
              setPending((current) => {
                const seen = new Set([
                  ...current.map((photo) => photo.id),
                  ...visibleIds,
                ]);
                return [
                  ...ordered.filter((photo) => !seen.has(photo.id)),
                  ...current,
                ];
              });
            }
          }
        } catch {
          // Offline atau request dibatalkan. Coba lagi pada interval berikutnya.
        } finally {
          inFlight = false;
          controller = null;
        }
      }

      if (!stopped) {
        timeoutId = setTimeout(() => void poll(), POLL_INTERVAL_MS);
      }
    }

    timeoutId = setTimeout(() => void poll(), POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      controller?.abort();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [eventSlug]);

  const goTo = useCallback(
    (offset: number) => {
      setActiveId((current) => {
        if (!current || photos.length === 0) return current;
        const index = photos.findIndex((photo) => photo.id === current);
        if (index < 0) return current;
        return photos[(index + offset + photos.length) % photos.length].id;
      });
    },
    [photos],
  );

  useEffect(() => {
    if (!activeId) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveId(null);
      if (event.key === "ArrowRight") goTo(1);
      if (event.key === "ArrowLeft") goTo(-1);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeId, goTo]);

  function showPending() {
    if (pending.length === 0) return;
    setPhotos((current) => {
      const seen = new Set(current.map((photo) => photo.id));
      return [...pending.filter((photo) => !seen.has(photo.id)), ...current];
    });
    setPending([]);
  }

  return (
    <>
      <div className="gallery-livebar">
        <span className="gallery-livebar__count">
          {photos.length} photostrip
        </span>
        <span className="sr-only" aria-live="polite">
          {pending.length > 0 ? `${pending.length} foto baru tersedia.` : ""}
        </span>
        {pending.length > 0 && (
          <button
            type="button"
            className="gallery-livebar__new"
            onClick={showPending}
            aria-label={`Muat ${pending.length} foto baru ke galeri`}
          >
            <Sparkles />
            {pending.length} foto baru
            <ArrowUp />
          </button>
        )}
      </div>

      {photos.length > 0 ? (
        <div className="gallery-grid">
          {photos.map((photo, index) => {
            const theme = themeById(photo.theme);
            return (
              <button
                key={photo.id}
                type="button"
                className="gallery-item"
                onClick={() => setActiveId(photo.id)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.url}
                  alt={`Photostrip ${theme.name} dari ${eventName}`}
                  loading={index < 3 ? "eager" : "lazy"}
                />
                <span className="gallery-item__badge">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerUrl(theme.emoji)} alt="" />
                  {theme.name} · {shortDate(photo.created_at)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="gallery-empty glass">
          <span className="gallery-empty__icon">
            <Images />
          </span>
          <h2 className="gallery-empty__title">Belum ada photostrip.</h2>
          <p className="gallery-empty__copy">
            Jadi yang pertama mengisi galeri {eventName}. Ambil empat pose, lalu
            simpan dari booth.
          </p>
          <Link href={`/e/${eventSlug}`} className="btn btn--primary">
            <Sparkles />
            Mulai berpose
          </Link>
        </div>
      )}

      {active && activeTheme && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Photostrip ${activeTheme.name}`}
          onClick={(clickEvent) => {
            if (clickEvent.target === clickEvent.currentTarget) {
              setActiveId(null);
            }
          }}
        >
          <button
            type="button"
            className="icon-btn lightbox__close"
            onClick={() => setActiveId(null)}
            aria-label="Tutup"
          >
            <X />
          </button>

          <div className="lightbox__panel">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="lightbox__img"
              src={active.url}
              alt={`Photostrip ${activeTheme.name} dari ${eventName}`}
            />
            <div className="lightbox__bar">
              <button
                type="button"
                onClick={() => goTo(-1)}
                aria-label="Foto sebelumnya"
              >
                <ChevronLeft />
              </button>
              <span
                style={{
                  padding: "0 8px",
                  fontSize: "0.7rem",
                  color: "rgba(245,250,255,0.6)",
                  whiteSpace: "nowrap",
                }}
              >
                {activeIndex + 1} / {photos.length} ·{" "}
                {LAYOUTS[active.layout].name}
              </span>
              <button
                type="button"
                onClick={() => goTo(1)}
                aria-label="Foto berikutnya"
              >
                <ChevronRight />
              </button>
              <a href={active.url} download target="_blank" rel="noreferrer">
                <Download />
                Buka file
              </a>
              <a
                href={active.url}
                target="_blank"
                rel="noreferrer"
                aria-label="Buka foto di tab baru"
              >
                <ExternalLink />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

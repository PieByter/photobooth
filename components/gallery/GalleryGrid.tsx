"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Flag,
  Images,
  Link2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";

import { LAYOUTS, stickerUrl, themeById } from "@/lib/themes";
import type { GalleryPhoto } from "@/lib/types";
import { useFocusTrap } from "@/components/useFocusTrap";
import { useLiveGallery } from "./useLiveGallery";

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
  hasMore: initialHasMore = false,
  eventSlug,
  eventName,
}: {
  photos: GalleryPhoto[];
  hasMore?: boolean;
  eventSlug: string;
  eventName: string;
}) {
  const { photos, pending, mergePending, appendPhotos } = useLiveGallery(
    initialPhotos,
    eventSlug,
  );
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [reportState, setReportState] = useState<{
    photoId: string;
    status: "sending" | "sent" | "error";
    message?: string;
  } | null>(null);

  const activeIndex = activeId
    ? photos.findIndex((photo) => photo.id === activeId)
    : -1;
  const active = activeIndex >= 0 ? photos[activeIndex] : null;
  const activeTheme = active ? themeById(active.theme) : null;
  const activeReport =
    active && reportState?.photoId === active.id ? reportState : null;
  const lightboxRef = useRef<HTMLDivElement>(null);
  useFocusTrap(Boolean(active), lightboxRef);

  useEffect(() => {
    if (activeId && !photos.some((photo) => photo.id === activeId)) {
      setActiveId(null);
    }
  }, [activeId, photos]);

  useEffect(() => {
    setReportState(null);
  }, [activeId]);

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

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore) return;
    const oldest = photos[photos.length - 1];
    if (!oldest) return;

    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const params = new URLSearchParams({
        eventSlug,
        before: oldest.created_at,
        beforeId: oldest.id,
        limit: "24",
      });
      const response = await fetch(`/api/photos?${params.toString()}`, {
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        photos?: GalleryPhoto[];
        hasMore?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Gagal memuat foto lama.");
      }
      appendPhotos(payload.photos ?? []);
      setHasMore(Boolean(payload.hasMore));
    } catch (error) {
      setLoadMoreError(
        error instanceof Error ? error.message : "Gagal memuat foto lama.",
      );
    } finally {
      setLoadingMore(false);
    }
  }, [appendPhotos, eventSlug, hasMore, loadingMore, photos]);

  async function reportPhoto(photoId: string) {
    if (reportState?.status === "sending") return;
    if (!window.confirm("Laporkan foto ini ke host acara?")) return;

    setReportState({ photoId, status: "sending" });
    try {
      const response = await fetch("/api/photos/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventSlug,
          photoId,
          reason: "user_report",
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Gagal mengirim laporan.");
      }
      setReportState({ photoId, status: "sent" });
    } catch (error) {
      setReportState({
        photoId,
        status: "error",
        message:
          error instanceof Error ? error.message : "Gagal mengirim laporan.",
      });
    }
  }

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

  return (
    <>
      <div className="gallery-livebar">
        <span className="gallery-livebar__count">
          {photos.length}
          {hasMore ? "+" : ""} photostrip
        </span>
        <span className="sr-only" aria-live="polite">
          {pending.length > 0 ? `${pending.length} foto baru tersedia.` : ""}
        </span>
        {pending.length > 0 && (
          <button
            type="button"
            className="gallery-livebar__new"
            onClick={mergePending}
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
                  src={photo.thumb_url ?? photo.url}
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

      {photos.length > 0 && (hasMore || loadingMore) && (
        <div className="gallery-more">
          {loadMoreError && (
            <span className="gallery-more__error" role="alert">
              {loadMoreError}
            </span>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void loadMore()}
            disabled={loadingMore}
          >
            {loadingMore ? <Loader2 className="spin" /> : <ChevronDown />}
            {loadingMore ? "Memuat foto lama..." : "Muat lebih banyak"}
          </button>
        </div>
      )}

      {active && activeTheme && (
        <div
          ref={lightboxRef}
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
              <a
                href={`/api/photos/download?eventSlug=${encodeURIComponent(eventSlug)}&photoId=${encodeURIComponent(active.id)}`}
              >
                <Download />
                Unduh
              </a>
              <button
                type="button"
                onClick={() => void reportPhoto(active.id)}
                disabled={
                  activeReport?.status === "sending" ||
                  activeReport?.status === "sent"
                }
                title={activeReport?.message ?? "Laporkan foto"}
              >
                <Flag />
                {activeReport?.status === "sending"
                  ? "Mengirim..."
                  : activeReport?.status === "sent"
                    ? "Terkirim"
                    : activeReport?.status === "error"
                      ? "Coba lagi"
                      : "Laporkan"}
              </button>
              <Link
                href={`/e/${eventSlug}/p/${active.id}`}
                target="_blank"
                rel="noreferrer"
                aria-label="Buka halaman foto"
                title="Halaman foto"
              >
                <Link2 />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

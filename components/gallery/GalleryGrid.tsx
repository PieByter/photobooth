"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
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
  eventSlug,
  eventName,
}: {
  photos: GalleryPhoto[];
  eventSlug: string;
  eventName: string;
}) {
  const { photos, pending, mergePending } = useLiveGallery(
    initialPhotos,
    eventSlug,
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeIndex = activeId
    ? photos.findIndex((photo) => photo.id === activeId)
    : -1;
  const active = activeIndex >= 0 ? photos[activeIndex] : null;
  const activeTheme = active ? themeById(active.theme) : null;

  useEffect(() => {
    if (activeId && !photos.some((photo) => photo.id === activeId)) {
      setActiveId(null);
    }
  }, [activeId, photos]);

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

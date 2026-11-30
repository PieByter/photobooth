"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  X,
} from "lucide-react";

import { LAYOUTS, stickerUrl, themeById } from "@/lib/themes";
import type { GalleryPhoto } from "@/lib/types";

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
  photos,
  eventName,
}: {
  photos: GalleryPhoto[];
  eventName: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex === null ? null : photos[activeIndex];
  const activeTheme = active ? themeById(active.theme) : null;

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") {
        setActiveIndex((current) =>
          current === null ? null : (current + 1) % photos.length,
        );
      }
      if (event.key === "ArrowLeft") {
        setActiveIndex((current) =>
          current === null
            ? null
            : (current - 1 + photos.length) % photos.length,
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeIndex, photos.length]);

  return (
    <>
      <div className="gallery-grid">
        {photos.map((photo, index) => {
          const theme = themeById(photo.theme);
          return (
            <button
              key={photo.id}
              type="button"
              className="gallery-item"
              onClick={() => setActiveIndex(index)}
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

      {active && activeTheme && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Photostrip ${activeTheme.name}`}
          onClick={(clickEvent) => {
            if (clickEvent.target === clickEvent.currentTarget) {
              setActiveIndex(null);
            }
          }}
        >
          <button
            type="button"
            className="icon-btn lightbox__close"
            onClick={() => setActiveIndex(null)}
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
                onClick={() =>
                  setActiveIndex((current) =>
                    current === null
                      ? null
                      : (current - 1 + photos.length) % photos.length,
                  )
                }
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
                {(activeIndex ?? 0) + 1} / {photos.length} ·{" "}
                {LAYOUTS[active.layout].name}
              </span>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((current) =>
                    current === null ? null : (current + 1) % photos.length,
                  )
                }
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

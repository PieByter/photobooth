import type { CSSProperties } from "react";

import { stickerUrl, themeCssVars, type Theme, type ThemeId } from "@/lib/themes";

const PHOTOS: Record<ThemeId, number> = {
  aurora: 2,
  halloween: 3,
  christmas: 4,
  imlek: 2,
  valentine: 1,
  birthday: 4,
  newyear: 3,
  lebaran: 4,
};

const PHOTO_FILTERS: Record<ThemeId, string> = {
  aurora: "saturate(1.08) brightness(1.03)",
  halloween: "sepia(0.28) saturate(1.25) contrast(1.06) brightness(0.94)",
  christmas: "saturate(1.1) contrast(1.03) brightness(1.03)",
  imlek: "sepia(0.24) saturate(1.28) contrast(1.04)",
  valentine: "sepia(0.1) saturate(1.1) brightness(1.05)",
  birthday: "saturate(1.22) brightness(1.06)",
  newyear: "contrast(1.08) saturate(0.92) sepia(0.1)",
  lebaran: "sepia(0.16) saturate(1.16) brightness(1.04)",
};

export function ThemeArt({
  theme,
  className = "",
}: {
  theme: Theme;
  className?: string;
}) {
  return (
    <div
      className={`theme-art theme-art--${theme.pattern} ${className}`}
      style={themeCssVars(theme) as CSSProperties}
      aria-hidden="true"
    >
      <div className="theme-art__glow theme-art__glow--a" />
      <div className="theme-art__glow theme-art__glow--b" />
      <div className="theme-art__mesh" />
      <div className="theme-art__backdrop-print" />
      <div className="theme-art__print">
        <div className="theme-art__photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/demo/demo-${PHOTOS[theme.id]}.jpg`}
            alt=""
            style={{ filter: PHOTO_FILTERS[theme.id] }}
            loading="lazy"
          />
          <span className="theme-art__tint" />
        </div>
        <div className="theme-art__caption">{theme.greeting}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="theme-art__sticker theme-art__sticker--1"
        src={stickerUrl(theme.stickers[0])}
        alt=""
        loading="lazy"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="theme-art__sticker theme-art__sticker--2"
        src={stickerUrl(theme.stickers[2] ?? theme.stickers[1])}
        alt=""
        loading="lazy"
      />
      <img
        className="theme-art__sticker theme-art__sticker--3"
        src={stickerUrl(theme.stickers[1])}
        alt=""
      />
    </div>
  );
}

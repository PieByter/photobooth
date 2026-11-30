import { ImageResponse } from "next/og";

import {
  getEventBySlug,
  getGalleryPhoto,
  getGalleryPhotoCount,
} from "@/lib/events";
import { themeById } from "@/lib/themes";
import { formatDateId } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WIDTH = 1200;
const HEIGHT = 630;

type OgType = "event" | "gallery" | "photo";

function normalizeType(value: string | null): OgType {
  return value === "gallery" || value === "photo" ? value : "event";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = (searchParams.get("slug") ?? "").trim();
  const photoId = (searchParams.get("photoId") ?? "").trim();
  const requestedType = normalizeType(searchParams.get("type"));

  const event = slug ? await getEventBySlug(slug) : null;
  const theme = themeById(event?.theme);
  const count = event ? await getGalleryPhotoCount(event.id) : 0;
  const photo =
    event && requestedType === "photo" && photoId
      ? await getGalleryPhoto(event.id, photoId)
      : null;
  const type: OgType = photo
    ? "photo"
    : requestedType === "gallery"
      ? "gallery"
      : "event";

  const eventName = event?.name ?? "KiraKira Photobooth";
  const label =
    type === "photo"
      ? "PHOTO PERMALINK"
      : type === "gallery"
        ? "GALERI ACARA"
        : "PHOTOBOOTH ACARA";
  const detail =
    type === "photo"
      ? "PHOTOSTRIP DARI"
      : type === "gallery"
        ? "KUMPULAN PHOTOSTRIP"
        : "PHOTOBOOTH UNTUK";
  const dateLabel = event ? formatDateId(new Date(event.created_at)) : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          background: `linear-gradient(135deg, ${theme.colors.bg[0]} 0%, ${theme.colors.bg[1]} 55%, ${theme.colors.bg[2]} 100%)`,
          color: theme.colors.ink,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: -140,
            top: -200,
            width: 560,
            height: 560,
            display: "flex",
            borderRadius: 9999,
            background: theme.colors.glow[0],
            opacity: 0.18,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: -160,
            bottom: -240,
            width: 660,
            height: 660,
            display: "flex",
            borderRadius: 9999,
            background: theme.colors.glow[1],
            opacity: 0.16,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: 250,
            top: -180,
            width: 340,
            height: 340,
            display: "flex",
            borderRadius: 9999,
            background: theme.colors.glow[2],
            opacity: 0.12,
          }}
        />

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            padding: "60px 76px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 46,
                  height: 46,
                  borderRadius: 14,
                  background: theme.colors.accent,
                  color: theme.colors.accentInk,
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                K
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                }}
              >
                <span
                  style={{
                    fontSize: 30,
                    fontWeight: 700,
                    letterSpacing: -1,
                  }}
                >
                  kirakii
                </span>
                <span
                  style={{
                    fontSize: 13,
                    letterSpacing: 5,
                    color: theme.colors.muted,
                  }}
                >
                  PHOTOBOOTH
                </span>
              </div>
            </div>

            <span
              style={{
                display: "flex",
                padding: "10px 18px",
                border: "1px solid rgba(255,255,255,0.18)",
                borderRadius: 999,
                color: theme.colors.muted,
                fontSize: 14,
                letterSpacing: 4,
              }}
            >
              {label}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flex: 1,
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: 44,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 18,
                maxWidth: type === "photo" ? 570 : 790,
                paddingBottom: 10,
              }}
            >
              <span
                style={{
                  display: "flex",
                  color: theme.colors.accent,
                  fontSize: 17,
                  letterSpacing: 4,
                }}
              >
                {detail}
              </span>
              <div
                style={{
                  display: "flex",
                  fontSize: type === "photo" ? 60 : 74,
                  fontWeight: 700,
                  lineHeight: 0.95,
                  letterSpacing: -3,
                  color: theme.colors.ink,
                }}
              >
                {eventName}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  color: theme.colors.muted,
                  fontSize: 22,
                }}
              >
                <span>{count} photostrip</span>
                <span style={{ opacity: 0.4 }}>·</span>
                <span>{theme.name}</span>
                {dateLabel && (
                  <>
                    <span style={{ opacity: 0.4 }}>·</span>
                    <span>{dateLabel}</span>
                  </>
                )}
              </div>
            </div>

            {photo ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 330,
                  height: 430,
                  padding: 12,
                  borderRadius: 22,
                  background: "rgba(255,255,255,0.06)",
                  border: "1px solid rgba(255,255,255,0.16)",
                }}
              >
                <img
                  src={photo.thumb_url ?? photo.url}
                  alt=""
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                    borderRadius: 12,
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 280,
                  height: 360,
                  gap: 10,
                  borderRadius: 24,
                  background: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.16)",
                }}
              >
                <span
                  style={{
                    display: "flex",
                    color: theme.colors.accent,
                    fontSize: 96,
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  K
                </span>
                <span
                  style={{
                    display: "flex",
                    color: theme.colors.muted,
                    fontSize: 16,
                    letterSpacing: 4,
                  }}
                >
                  KIRAKIRA
                </span>
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              color: theme.colors.muted,
              fontSize: 18,
            }}
          >
            <span>Momen biasa, kilau luar biasa.</span>
            <span>{event ? `/e/${event.slug}` : "kirakii photobooth"}</span>
          </div>
        </div>
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      headers: {
        "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}

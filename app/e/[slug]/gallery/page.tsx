import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  GalleryVerticalEnd,
  Home,
  Images,
  MonitorPlay,
  ShieldCheck,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { GalleryGrid } from "@/components/gallery/GalleryGrid";
import { GalleryModeration } from "@/components/gallery/GalleryModeration";
import { GallerySlideshow } from "@/components/gallery/GallerySlideshow";
import { Logo } from "@/components/Logo";
import { getEventBySlug, getGalleryPhotoPage } from "@/lib/events";
import {
  stickerUrl,
  themeById,
  themeCssVars,
  type ThemeId,
} from "@/lib/themes";

export const dynamic = "force-dynamic";

type GalleryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
};

export async function generateMetadata({
  params,
}: Pick<GalleryPageProps, "params">): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return { title: "Galeri tidak ditemukan" };

  const title = `Galeri ${event.name}`;
  const description = `Kumpulan photostrip dari acara ${event.name} di KiraKira Photobooth.`;
  const ogImage = `/api/og?slug=${encodeURIComponent(slug)}&type=gallery`;
  const ogAlt = `Galeri photostrip ${event.name}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "KiraKira Photobooth",
      images: [{ url: ogImage, width: 1200, height: 630, alt: ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function GalleryPage({
  params,
  searchParams,
}: GalleryPageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const theme = themeById(event.theme as ThemeId);
  const mode = Array.isArray(query.mode) ? query.mode[0] : query.mode;

  if (mode === "moderate") {
    return (
      <GalleryModeration
        eventSlug={event.slug}
        eventName={event.name}
        eventThemeId={theme.id}
      />
    );
  }

  const page = await getGalleryPhotoPage(
    event.id,
    mode === "slideshow" ? 80 : 24,
  );
  const photos = page.photos;

  if (mode === "slideshow") {
    return (
      <GallerySlideshow
        photos={photos}
        eventSlug={event.slug}
        eventName={event.name}
        eventThemeId={theme.id}
      />
    );
  }

  return (
    <main
      className="page-shell"
      style={themeCssVars(theme) as CSSProperties}
    >
      <Ambient theme={theme} />
      <div className="page-content">
        <header className="page-top">
          <div className="page-top__bar glass glass--nav">
            <div className="page-top__left">
              <Link
                href={`/e/${event.slug}`}
                className="icon-btn"
                aria-label="Kembali ke booth acara"
              >
                <ArrowLeft />
              </Link>
              <Link href="/">
                <Logo />
              </Link>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link
                href="/"
                className="icon-btn gallery-home-link"
                aria-label="Beranda"
                title="Beranda"
              >
                <Home />
              </Link>
              <Link href={`/e/${event.slug}`} className="btn btn--ghost btn--sm">
                <Camera />
                Foto lagi
              </Link>
            </div>
          </div>
        </header>

        <div className="gallery-main">
          <div className="gallery-head">
            <div className="gallery-head__left">
              <span className="eyebrow">
                <GalleryVerticalEnd />
                Galeri acara
              </span>
              <h1 className="gallery-title">
                {event.name}
                <em>.</em>
              </h1>
              <div className="gallery-sub">
                <span className="gallery-sub__theme">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerUrl(theme.emoji)} alt="" />
                  {theme.name}
                </span>
                <span>·</span>
                <span className="gallery-sub__live">
                  <span className="live-dot" aria-hidden="true" />
                  Live · diperbarui otomatis
                </span>
              </div>
            </div>
            <div className="gallery-actions">
              <Link
                href={`/e/${event.slug}/gallery?mode=moderate`}
                className="btn btn--ghost"
              >
                <ShieldCheck />
                Kelola
              </Link>
              <Link
                href={`/e/${event.slug}/gallery?mode=slideshow`}
                className="btn btn--ghost"
              >
                <MonitorPlay />
                Layar acara
              </Link>
              <Link href={`/e/${event.slug}`} className="btn btn--primary">
                <Camera />
                Ambil foto
              </Link>
            </div>
          </div>

          <GalleryGrid
            photos={photos}
            hasMore={page.hasMore}
            eventSlug={event.slug}
            eventName={event.name}
          />

          <div className="gallery-sub" style={{ marginTop: 30 }}>
            <span>
              <Images size={13} style={{ display: "inline", marginRight: 5 }} />
              Foto hanya muncul setelah tamu menekan “Simpan ke galeri”.
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}

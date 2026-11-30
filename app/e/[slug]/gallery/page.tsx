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
  Sparkles,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { GalleryGrid } from "@/components/gallery/GalleryGrid";
import { Logo } from "@/components/Logo";
import { getEventBySlug, getGalleryPhotos } from "@/lib/events";
import {
  stickerUrl,
  themeById,
  themeCssVars,
  type ThemeId,
} from "@/lib/themes";

export const dynamic = "force-dynamic";

type GalleryPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: GalleryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return { title: "Galeri tidak ditemukan" };
  return {
    title: `Galeri ${event.name}`,
    description: `Kumpulan photostrip dari acara ${event.name} di KiraKira Photobooth.`,
  };
}

export default async function GalleryPage({ params }: GalleryPageProps) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const photos = await getGalleryPhotos(event.id);
  const theme = themeById(event.theme as ThemeId);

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
                <span>{photos.length} photostrip</span>
                <span>·</span>
                <span>Diperbarui otomatis</span>
              </div>
            </div>
            <div className="gallery-actions">
              <Link href={`/e/${event.slug}`} className="btn btn--primary">
                <Camera />
                Ambil foto
              </Link>
            </div>
          </div>

          {photos.length > 0 ? (
            <GalleryGrid photos={photos} eventName={event.name} />
          ) : (
            <div className="gallery-empty glass">
              <span className="gallery-empty__icon">
                <Images />
              </span>
              <h2 className="gallery-empty__title">Belum ada photostrip.</h2>
              <p className="gallery-empty__copy">
                Jadi yang pertama mengisi galeri {event.name}. Ambil empat pose,
                lalu simpan dari booth.
              </p>
              <Link href={`/e/${event.slug}`} className="btn btn--primary">
                <Sparkles />
                Mulai berpose
              </Link>
            </div>
          )}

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

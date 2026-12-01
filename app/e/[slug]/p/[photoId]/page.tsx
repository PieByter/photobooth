import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Download,
  GalleryVerticalEnd,
  Images,
  Sparkles,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { Logo } from "@/components/Logo";
import { getEventBySlug, getGalleryPhoto } from "@/lib/events";
import {
  LAYOUTS,
  stickerUrl,
  themeById,
  themeCssVars,
  type ThemeId,
} from "@/lib/themes";
import { formatDateId } from "@/lib/utils";

export const dynamic = "force-dynamic";

type PhotoPageProps = {
  params: Promise<{ slug: string; photoId: string }>;
};

export async function generateMetadata({
  params,
}: PhotoPageProps): Promise<Metadata> {
  const { slug, photoId } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return { title: "Foto tidak ditemukan" };

  const photo = await getGalleryPhoto(event.id, photoId);
  if (!photo) return { title: "Foto tidak ditemukan" };

  const photoTheme = themeById(photo.theme);
  const title = `Photostrip ${photoTheme.name} · ${event.name}`;
  const description = `Photostrip ${photoTheme.name} dari ${event.name} di KiraKira Photobooth.`;
  const ogImage = `/api/og?slug=${encodeURIComponent(slug)}&type=photo&photoId=${encodeURIComponent(photoId)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "KiraKira Photobooth",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: `Photostrip ${photoTheme.name} dari ${event.name}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function PhotoPage({ params }: PhotoPageProps) {
  const { slug, photoId } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const photo = await getGalleryPhoto(event.id, photoId);
  if (!photo) notFound();

  const theme = themeById(event.theme as ThemeId);
  const photoTheme = themeById(photo.theme);
  const galleryHref = `/e/${event.slug}/gallery`;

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
                href={galleryHref}
                className="icon-btn"
                aria-label="Kembali ke galeri"
              >
                <ArrowLeft />
              </Link>
              <Link href="/">
                <Logo />
              </Link>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href={galleryHref} className="btn btn--ghost btn--sm">
                <GalleryVerticalEnd />
                Galeri
              </Link>
              <Link
                href={`/e/${event.slug}`}
                className="btn btn--primary btn--sm"
              >
                <Camera />
                Foto lagi
              </Link>
            </div>
          </div>
        </header>

        <div className="photo-page">
          <div className="photo-page__frame glass">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="photo-page__img"
              src={photo.url}
              alt={`Photostrip ${photoTheme.name} dari ${event.name}`}
            />
          </div>

          <aside className="photo-page__panel glass">
            <span className="eyebrow">
              <Sparkles />
              Photostrip acara
            </span>
            <h1 className="photo-page__title">
              {event.name}
              <em>.</em>
            </h1>
            <p className="photo-page__copy">
              Photostrip ini tersimpan di galeri acara. Bagikan halaman ini atau
              unduh file aslinya.
            </p>

            <div className="photo-page__meta">
              <span className="review__chip">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stickerUrl(photoTheme.emoji)} alt="" />
                {photoTheme.name}
              </span>
              <span className="review__chip">
                {LAYOUTS[photo.layout].name}
              </span>
              <span className="review__chip">
                {formatDateId(new Date(photo.created_at))}
              </span>
            </div>

            <div className="photo-page__actions">
              <a
                href={`/api/photos/download?eventSlug=${encodeURIComponent(event.slug)}&photoId=${encodeURIComponent(photo.id)}`}
                className="btn btn--primary"
              >
                <Download />
                Unduh foto
              </a>
              <Link href={galleryHref} className="btn btn--ghost">
                <Images />
                Lihat galeri
              </Link>
            </div>

            <Link href={`/e/${event.slug}`} className="upload-link">
              <Camera />
              Ambil foto lagi
            </Link>

            <p className="photo-page__note">
              Halaman ini bisa dibagikan ke teman atau keluarga.
            </p>
          </aside>
        </div>
      </div>
    </main>
  );
}

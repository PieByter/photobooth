import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Booth } from "@/components/booth/Booth";
import { getEventBySlug } from "@/lib/events";
import {
  DEFAULT_LAYOUT,
  isLayoutId,
  isThemeId,
  themeById,
} from "@/lib/themes";
import type { BoothEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

type EventPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) return { title: "Acara tidak ditemukan" };
  return {
    title: event.name,
    description:
      event.welcome ??
      `Photobooth ${event.name}. Pilih tema, berpose, dan simpan photostrip ke galeri acara.`,
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);
  if (!event) notFound();

  const theme = isThemeId(event.theme) ? event.theme : themeById("aurora").id;
  const layout = isLayoutId(event.layout) ? event.layout : DEFAULT_LAYOUT;

  const boothEvent: BoothEvent = {
    slug: event.slug,
    name: event.name,
    welcome: event.welcome,
    theme,
    layout,
    lockTheme: event.lock_theme,
    lockLayout: event.lock_layout,
  };

  return (
    <Booth
      initialTheme={theme}
      initialLayout={layout}
      event={boothEvent}
    />
  );
}

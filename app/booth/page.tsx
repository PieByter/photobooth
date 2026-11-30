import type { Metadata } from "next";

import { Booth } from "@/components/booth/Booth";
import {
  DEFAULT_LAYOUT,
  isLayoutId,
  isThemeId,
  themeById,
} from "@/lib/themes";

export const metadata: Metadata = {
  title: "Studio",
  description:
    "Photobooth langsung di browser. Pilih tema, berpose, dan unduh photostrip.",
};

type BoothPageProps = {
  searchParams: Promise<{ theme?: string; layout?: string }>;
};

export default async function BoothPage({ searchParams }: BoothPageProps) {
  const params = await searchParams;
  const theme = isThemeId(params.theme) ? params.theme : themeById("aurora").id;
  const layout = isLayoutId(params.layout) ? params.layout : DEFAULT_LAYOUT;

  return <Booth initialTheme={theme} initialLayout={layout} />;
}

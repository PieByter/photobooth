import {
  Film,
  GalleryVerticalEnd,
  Grid3x3,
  LayoutGrid,
  RectangleHorizontal,
  Rows3,
  Square,
} from "lucide-react";

import type { LayoutId } from "@/lib/themes";

export const LAYOUT_ICONS: Record<LayoutId, typeof GalleryVerticalEnd> = {
  strip: GalleryVerticalEnd,
  strip3: Rows3,
  grid: LayoutGrid,
  grid6: Grid3x3,
  single: RectangleHorizontal,
  polaroid: Square,
  film: Film,
};

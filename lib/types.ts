import type { LayoutId, ThemeId } from "./themes";

export type EventRecord = {
  id: string;
  slug: string;
  name: string;
  welcome: string | null;
  theme: ThemeId;
  layout: LayoutId;
  lock_theme: boolean;
  lock_layout: boolean;
  created_at: string;
};

export type PhotoRecord = {
  id: string;
  event_id: string;
  path: string;
  thumb_path: string | null;
  hidden_at: string | null;
  theme: ThemeId;
  layout: LayoutId;
  created_at: string;
};

export type GalleryPhoto = {
  id: string;
  url: string;
  thumb_url: string | null;
  hidden_at: string | null;
  theme: ThemeId;
  layout: LayoutId;
  created_at: string;
};

export type ModerationPhoto = GalleryPhoto & {
  report_count: number;
};

export type BoothEvent = {
  slug: string;
  name: string;
  welcome: string | null;
  theme: ThemeId;
  layout: LayoutId;
  lockTheme: boolean;
  lockLayout: boolean;
};

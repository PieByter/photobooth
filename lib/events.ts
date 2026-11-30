import { cache } from "react";

import {
  isLayoutId,
  isThemeId,
  type LayoutId,
  type ThemeId,
} from "@/lib/themes";
import { publicPhotoUrl, getServiceClient } from "@/lib/supabase/server";
import type {
  EventRecord,
  GalleryPhoto,
  PhotoRecord,
} from "@/lib/types";

export const getEventBySlug = cache(
  async (slug: string): Promise<EventRecord | null> => {
    const client = getServiceClient();
    if (!client) return null;
    const { data, error } = await client
      .from("events")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      console.error("getEventBySlug", error.message);
      return null;
    }
    return (data as EventRecord | null) ?? null;
  },
);

export async function getGalleryPhotos(
  eventId: string,
  limit = 80,
): Promise<GalleryPhoto[]> {
  const client = getServiceClient();
  if (!client) return [];
  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("getGalleryPhotos", error.message);
    return [];
  }
  return ((data ?? []) as PhotoRecord[]).map((photo) => ({
    id: photo.id,
    url: publicPhotoUrl(photo.path),
    theme: (isThemeId(photo.theme) ? photo.theme : "aurora") as ThemeId,
    layout: (isLayoutId(photo.layout) ? photo.layout : "strip") as LayoutId,
    created_at: photo.created_at,
  }));
}

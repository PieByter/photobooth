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

function toGalleryPhoto(photo: PhotoRecord): GalleryPhoto {
  return {
    id: photo.id,
    url: publicPhotoUrl(photo.path),
    theme: (isThemeId(photo.theme) ? photo.theme : "aurora") as ThemeId,
    layout: (isLayoutId(photo.layout) ? photo.layout : "strip") as LayoutId,
    created_at: photo.created_at,
  };
}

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
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("getGalleryPhotos", error.message);
    return [];
  }
  return ((data ?? []) as PhotoRecord[]).map(toGalleryPhoto);
}

/**
 * Ambil foto yang lebih baru dari cursor `after`.
 * Memakai `gte` agar foto dengan timestamp yang sama tidak terlewat;
 * duplikasi disaring oleh client berdasarkan id.
 *
 * Jika cursor ada, hasil diurutkan naik agar batch besar tidak terlewat:
 * client memajukan cursor ke foto terbaru di batch, lalu meminta batch
 * berikutnya pada polling selanjutnya.
 */
export async function getGalleryPhotosSince(
  eventId: string,
  after: string | null,
  limit = 60,
): Promise<GalleryPhoto[]> {
  const client = getServiceClient();
  if (!client) return [];
  const ascending = Boolean(after);
  const base = client.from("photos").select("*").eq("event_id", eventId);
  const filtered = after ? base.gte("created_at", after) : base;
  const { data, error } = await filtered
    .order("created_at", { ascending })
    .order("id", { ascending })
    .limit(limit);
  if (error) {
    console.error("getGalleryPhotosSince", error.message);
    return [];
  }
  return ((data ?? []) as PhotoRecord[]).map(toGalleryPhoto);
}

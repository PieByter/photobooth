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
    thumb_url: photo.thumb_path ? publicPhotoUrl(photo.thumb_path) : null,
    theme: (isThemeId(photo.theme) ? photo.theme : "aurora") as ThemeId,
    layout: (isLayoutId(photo.layout) ? photo.layout : "strip") as LayoutId,
    created_at: photo.created_at,
  };
}

export async function getGalleryPhotoCount(eventId: string): Promise<number> {
  const client = getServiceClient();
  if (!client) return 0;
  const { count, error } = await client
    .from("photos")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId);
  if (error) {
    console.error("getGalleryPhotoCount", error.message);
    return 0;
  }
  return count ?? 0;
}

export async function getGalleryPhoto(
  eventId: string,
  photoId: string,
): Promise<GalleryPhoto | null> {
  const client = getServiceClient();
  if (!client) return null;
  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .eq("id", photoId)
    .maybeSingle();
  if (error) {
    console.error("getGalleryPhoto", error.message);
    return null;
  }
  return data ? toGalleryPhoto(data as PhotoRecord) : null;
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

export async function getGalleryPhotoPage(
  eventId: string,
  limit = 24,
): Promise<{ photos: GalleryPhoto[]; hasMore: boolean }> {
  const photos = await getGalleryPhotos(eventId, limit + 1);
  return {
    photos: photos.slice(0, limit),
    hasMore: photos.length > limit,
  };
}

/**
 * Ambil foto yang lebih lama dari cursor `(before, beforeId)`.
 * Dua query dipakai agar foto dengan timestamp yang sama tidak terlewat.
 */
export async function getGalleryPhotosBefore(
  eventId: string,
  before: string,
  beforeId: string,
  limit = 24,
): Promise<{ photos: GalleryPhoto[]; hasMore: boolean }> {
  const client = getServiceClient();
  if (!client) return { photos: [], hasMore: false };

  const fetchLimit = limit + 1;
  const [olderResult, sameTimeResult] = await Promise.all([
    client
      .from("photos")
      .select("*")
      .eq("event_id", eventId)
      .lt("created_at", before)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(fetchLimit),
    client
      .from("photos")
      .select("*")
      .eq("event_id", eventId)
      .eq("created_at", before)
      .lt("id", beforeId)
      .order("id", { ascending: false })
      .limit(fetchLimit),
  ]);

  if (olderResult.error || sameTimeResult.error) {
    console.error(
      "getGalleryPhotosBefore",
      olderResult.error?.message ?? sameTimeResult.error?.message,
    );
    return { photos: [], hasMore: false };
  }

  const merged = [
    ...((olderResult.data ?? []) as PhotoRecord[]),
    ...((sameTimeResult.data ?? []) as PhotoRecord[]),
  ].sort(
    (a, b) =>
      b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id),
  );

  return {
    photos: merged.slice(0, limit).map(toGalleryPhoto),
    hasMore: merged.length > limit,
  };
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

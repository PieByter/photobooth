import { cache } from "react";

import {
  isLayoutId,
  isThemeId,
  type LayoutId,
  type ThemeId,
} from "@/lib/themes";
import { getServiceClient, signedPhotoUrls } from "@/lib/supabase/server";
import type {
  EventRecord,
  GalleryPhoto,
  ModerationPhoto,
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

async function toGalleryPhotos(records: PhotoRecord[]): Promise<GalleryPhoto[]> {
  const paths = records.flatMap((photo) =>
    photo.thumb_path ? [photo.path, photo.thumb_path] : [photo.path],
  );
  const urls = await signedPhotoUrls(paths);

  return records.map((photo) => ({
    id: photo.id,
    url: urls.get(photo.path) ?? "",
    thumb_url: photo.thumb_path ? (urls.get(photo.thumb_path) ?? null) : null,
    hidden_at: photo.hidden_at ?? null,
    theme: (isThemeId(photo.theme) ? photo.theme : "aurora") as ThemeId,
    layout: (isLayoutId(photo.layout) ? photo.layout : "strip") as LayoutId,
    created_at: photo.created_at,
  }));
}

export async function getGalleryPhotoCount(eventId: string): Promise<number> {
  const client = getServiceClient();
  if (!client) return 0;
  const { count, error } = await client
    .from("photos")
    .select("*", { count: "exact", head: true })
    .eq("event_id", eventId)
    .is("hidden_at", null);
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
    .is("hidden_at", null)
    .maybeSingle();
  if (error) {
    console.error("getGalleryPhoto", error.message);
    return null;
  }
  return data ? (await toGalleryPhotos([data as PhotoRecord]))[0] : null;
}

export async function getGalleryPhotosByIds(
  eventId: string,
  photoIds: string[],
): Promise<GalleryPhoto[]> {
  if (photoIds.length === 0) return [];
  const client = getServiceClient();
  if (!client) return [];

  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .is("hidden_at", null)
    .in("id", photoIds);
  if (error) {
    console.error("getGalleryPhotosByIds", error.message);
    throw new Error("Gagal memperbarui link foto.");
  }
  return toGalleryPhotos((data ?? []) as PhotoRecord[]);
}

export async function getModerationPhotosByIds(
  eventId: string,
  photoIds: string[],
): Promise<ModerationPhoto[]> {
  if (photoIds.length === 0) return [];
  const client = getServiceClient();
  if (!client) return [];

  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .in("id", photoIds);
  if (error) {
    console.error("getModerationPhotosByIds", error.message);
    throw new Error("Gagal memperbarui link foto host.");
  }

  const photos = (data ?? []) as PhotoRecord[];
  const reportCounts = await getPhotoReportCounts(photos.map((photo) => photo.id));
  const signedPhotos = await toGalleryPhotos(photos);
  return signedPhotos.map((photo) => ({
    ...photo,
    report_count: reportCounts.get(photo.id) ?? 0,
  }));
}

export async function getPhotoRecord(
  eventId: string,
  photoId: string,
): Promise<PhotoRecord | null> {
  const client = getServiceClient();
  if (!client) return null;
  const { data, error } = await client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .eq("id", photoId)
    .maybeSingle();
  if (error) {
    console.error("getPhotoRecord", error.message);
    return null;
  }
  return (data as PhotoRecord | null) ?? null;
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
    .is("hidden_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("getGalleryPhotos", error.message);
    return [];
  }
  return toGalleryPhotos((data ?? []) as PhotoRecord[]);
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
      .is("hidden_at", null)
      .lt("created_at", before)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(fetchLimit),
    client
      .from("photos")
      .select("*")
      .eq("event_id", eventId)
      .is("hidden_at", null)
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
    photos: await toGalleryPhotos(merged.slice(0, limit)),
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
  const base = client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .is("hidden_at", null);
  const filtered = after ? base.gte("created_at", after) : base;
  const { data, error } = await filtered
    .order("created_at", { ascending })
    .order("id", { ascending })
    .limit(limit);
  if (error) {
    console.error("getGalleryPhotosSince", error.message);
    return [];
  }
  return toGalleryPhotos((data ?? []) as PhotoRecord[]);
}

export async function getPhotoReportCounts(
  photoIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (photoIds.length === 0) return counts;

  const client = getServiceClient();
  if (!client) return counts;

  const { data, error } = await client
    .from("photo_reports")
    .select("photo_id")
    .in("photo_id", photoIds);
  if (error) {
    console.error("getPhotoReportCounts", error.message);
    return counts;
  }

  for (const row of (data ?? []) as Array<{ photo_id: string }>) {
    counts.set(row.photo_id, (counts.get(row.photo_id) ?? 0) + 1);
  }
  return counts;
}

export async function getModerationPhotos(
  eventId: string,
  limit = 60,
  before?: string | null,
  beforeId?: string | null,
): Promise<{ photos: ModerationPhoto[]; hasMore: boolean }> {
  const client = getServiceClient();
  if (!client) return { photos: [], hasMore: false };

  let query = client
    .from("photos")
    .select("*")
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (before && beforeId) {
    const [olderResult, sameTimeResult] = await Promise.all([
      client
        .from("photos")
        .select("*")
        .eq("event_id", eventId)
        .lt("created_at", before)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit + 1),
      client
        .from("photos")
        .select("*")
        .eq("event_id", eventId)
        .eq("created_at", before)
        .lt("id", beforeId)
        .order("id", { ascending: false })
        .limit(limit + 1),
    ]);

    if (olderResult.error || sameTimeResult.error) {
      console.error(
        "getModerationPhotos",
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
    const pageRows = merged.slice(0, limit);
    const reportCounts = await getPhotoReportCounts(
      pageRows.map((photo) => photo.id),
    );
    const photos = await toGalleryPhotos(pageRows);
    return {
      photos: photos.map((photo) => ({
        ...photo,
        report_count: reportCounts.get(photo.id) ?? 0,
      })),
      hasMore: merged.length > limit,
    };
  }

  const { data, error } = await query.limit(limit + 1);
  if (error) {
    console.error("getModerationPhotos", error.message);
    return { photos: [], hasMore: false };
  }
  const rows = (data ?? []) as PhotoRecord[];
  const pageRows = rows.slice(0, limit);
  const reportCounts = await getPhotoReportCounts(pageRows.map((photo) => photo.id));
  const photos = await toGalleryPhotos(pageRows);
  return {
    photos: photos.map((photo) => ({
      ...photo,
    report_count: reportCounts.get(photo.id) ?? 0,
    })),
    hasMore: rows.length > limit,
  };
}

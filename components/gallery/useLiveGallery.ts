"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { GalleryPhoto } from "@/lib/types";

const POLL_INTERVAL_MS = 12_000;
const POLL_LIMIT = 60;
const SIGNED_URL_REFRESH_MS = 2 * 60_000;
const SIGNED_URL_REFRESH_BATCH = 80;

/**
 * Polling foto baru untuk galeri. Foto yang lebih baru dikumpulkan di
 * `pending` agar pemanggil bisa memilih kapan memasukkannya ke daftar.
 */
export function useLiveGallery(
  initialPhotos: GalleryPhoto[],
  eventSlug: string,
) {
  const [photos, setPhotos] = useState(initialPhotos);
  const [pending, setPending] = useState<GalleryPhoto[]>([]);
  const cursorRef = useRef<string | null>(initialPhotos[0]?.created_at ?? null);
  const knownIdsRef = useRef(new Set(initialPhotos.map((photo) => photo.id)));
  const photosRef = useRef(photos);
  const pendingRef = useRef(pending);
  photosRef.current = photos;
  pendingRef.current = pending;

  useEffect(() => {
    knownIdsRef.current = new Set(
      [...photos, ...pending].map((photo) => photo.id),
    );
  }, [photos, pending]);

  useEffect(() => {
    let stopped = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    let inFlight = false;
    let lastSignedUrlRefresh = Date.now();

    async function refreshSignedUrls(signal: AbortSignal) {
      const currentPhotos = [...photosRef.current, ...pendingRef.current];
      if (currentPhotos.length === 0) return;
      lastSignedUrlRefresh = Date.now();

      const ids = [...new Set(currentPhotos.map((photo) => photo.id))];
      const refreshed = new Map<string, GalleryPhoto>();
      for (let offset = 0; offset < ids.length; offset += SIGNED_URL_REFRESH_BATCH) {
        const batch = ids.slice(offset, offset + SIGNED_URL_REFRESH_BATCH);
        const params = new URLSearchParams({
          eventSlug,
          refresh: "1",
          photoIds: batch.join(","),
        });
        const response = await fetch(`/api/photos?${params.toString()}`, {
          cache: "no-store",
          signal,
        });
        if (!response.ok) return;
        const payload = (await response.json()) as {
          photos?: GalleryPhoto[];
        };
        for (const photo of payload.photos ?? []) refreshed.set(photo.id, photo);
      }

      if (stopped) return;
      const visibleIds = new Set(refreshed.keys());
      const update = (current: GalleryPhoto[]) =>
        current
          .filter((photo) => visibleIds.has(photo.id))
          .map((photo) => ({ ...photo, ...refreshed.get(photo.id)! }));
      setPhotos(update);
      setPending(update);
    }

    async function poll() {
      if (stopped || inFlight) return;

      if (document.visibilityState === "visible") {
        inFlight = true;
        controller = new AbortController();
        try {
          const hadCursor = Boolean(cursorRef.current);
          const params = new URLSearchParams({
            eventSlug,
            limit: String(POLL_LIMIT),
          });
          if (cursorRef.current) params.set("after", cursorRef.current);
          const response = await fetch(`/api/photos?${params.toString()}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (response.ok) {
            const payload = (await response.json()) as {
              photos?: GalleryPhoto[];
            };
            const visibleIds = new Set(
              photosRef.current.map((photo) => photo.id),
            );
            const incoming = (payload.photos ?? []).filter(
              (photo) =>
                !knownIdsRef.current.has(photo.id) &&
                !visibleIds.has(photo.id),
            );
            if (incoming.length > 0) {
              // Tanpa cursor, API mengembalikan foto terbaru (desc).
              // Dengan cursor, API mengembalikan batch naik (asc) agar
              // foto yang datang bersamaan tidak terlewat.
              const ordered = hadCursor ? [...incoming].reverse() : incoming;
              cursorRef.current = hadCursor
                ? incoming[incoming.length - 1].created_at
                : incoming[0].created_at;
              setPending((current) => {
                const seen = new Set([
                  ...current.map((photo) => photo.id),
                  ...visibleIds,
                ]);
                return [
                  ...ordered.filter((photo) => !seen.has(photo.id)),
                  ...current,
                ];
              });
            }
          }

          if (Date.now() - lastSignedUrlRefresh >= SIGNED_URL_REFRESH_MS) {
            await refreshSignedUrls(controller.signal);
          }
        } catch {
          // Offline atau request dibatalkan. Coba lagi pada interval berikutnya.
        } finally {
          inFlight = false;
          controller = null;
        }
      }

      if (!stopped) {
        timeoutId = setTimeout(() => void poll(), POLL_INTERVAL_MS);
      }
    }

    timeoutId = setTimeout(() => void poll(), POLL_INTERVAL_MS);

    return () => {
      stopped = true;
      controller?.abort();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [eventSlug]);

  const mergePending = useCallback(() => {
    if (pending.length === 0) return;
    setPhotos((current) => {
      const seen = new Set(current.map((photo) => photo.id));
      return [...pending.filter((photo) => !seen.has(photo.id)), ...current];
    });
    setPending([]);
  }, [pending]);

  const appendPhotos = useCallback((incoming: GalleryPhoto[]) => {
    if (incoming.length === 0) return;
    setPhotos((current) => {
      const seen = new Set(current.map((photo) => photo.id));
      return [...current, ...incoming.filter((photo) => !seen.has(photo.id))];
    });
  }, []);

  return { photos, pending, mergePending, appendPhotos };
}

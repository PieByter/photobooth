"use client";

import { useEffect } from "react";

import { flushQueuedUploads } from "@/lib/offline-uploads";

/**
 * Mencoba mengunggah foto yang tertunda saat aplikasi online,
 * tab kembali terlihat, atau setiap 45 detik selama aplikasi terbuka.
 */
export function OfflineUploadQueue() {
  useEffect(() => {
    let stopped = false;
    let running = false;

    async function flush() {
      if (stopped || running || !navigator.onLine) return;
      running = true;
      try {
        await flushQueuedUploads();
      } catch {
        // Penyimpanan offline tidak tersedia; jangan ganggu halaman.
      } finally {
        running = false;
      }
    }

    void flush();

    function onOnline() {
      void flush();
    }

    function onVisibilityChange() {
      if (document.visibilityState === "visible") void flush();
    }

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibilityChange);
    const interval = window.setInterval(() => void flush(), 45_000);

    return () => {
      stopped = true;
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.clearInterval(interval);
    };
  }, []);

  return null;
}

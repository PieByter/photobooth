"use client";

import { downloadBlob } from "./render-strip";

type SharePayload = {
  blob: Blob;
  filename: string;
  title: string;
  text: string;
};

export async function shareOrDownload({ blob, filename, title, text }: SharePayload) {
  const file = new File([blob], filename, { type: blob.type || "image/jpeg" });
  const navigatorWithShare = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string; text?: string }) => Promise<void>;
  };
  if (
    typeof navigatorWithShare.share === "function" &&
    typeof navigatorWithShare.canShare === "function" &&
    navigatorWithShare.canShare({ files: [file] })
  ) {
    try {
      await navigatorWithShare.share({ files: [file], title, text });
      return "shared" as const;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled" as const;
      }
    }
  }
  downloadBlob(blob, filename);
  return "downloaded" as const;
}

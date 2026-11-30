"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";

const DISMISS_KEY = "kirakii-install-dismissed";
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

export function InstallPrompt() {
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      if (Date.now() - dismissedAt < DISMISS_MS) return;
    } catch {
      // localStorage bisa diblokir; tetap tampilkan prompt.
    }

    const userAgent = navigator.userAgent;
    const isIos =
      /iPad|iPhone|iPod/.test(userAgent) && !("MSStream" in window);
    setIos(isIos);

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (isIos) {
      timer = setTimeout(() => setVisible(true), 2500);
    }

    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
      setVisible(true);
    }

    function onInstalled() {
      setVisible(false);
      setPromptEvent(null);
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    await promptEvent.userChoice.catch(() => null);
    setPromptEvent(null);
    setVisible(false);
  }

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Abaikan jika storage tidak tersedia.
    }
  }

  if (!visible) return null;

  return (
    <aside
      className="install-prompt glass"
      aria-label="Pasang KiraKira Photobooth"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="install-prompt__icon"
        src="/icons/icon-192.png"
        alt=""
        width={44}
        height={44}
      />
      <div className="install-prompt__copy">
        <strong>Pasang KiraKira di HP</strong>
        {ios ? (
          <span>
            Ketuk <Share2 className="install-prompt__share" aria-hidden="true" />{" "}
            lalu pilih <b>Add to Home Screen</b>.
          </span>
        ) : (
          <span>Buka lebih cepat seperti aplikasi, tanpa Play Store.</span>
        )}
      </div>
      {!ios && promptEvent && (
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={() => void install()}
        >
          <Download />
          Pasang
        </button>
      )}
      <button
        type="button"
        className="icon-btn install-prompt__close"
        onClick={dismiss}
        aria-label="Tutup"
      >
        <X />
      </button>
    </aside>
  );
}

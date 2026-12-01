"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  Camera,
  Eye,
  EyeOff,
  Flag,
  GalleryVerticalEnd,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { Logo } from "@/components/Logo";
import {
  LAYOUTS,
  stickerUrl,
  themeById,
  themeCssVars,
  type ThemeId,
} from "@/lib/themes";
import type { ModerationPhoto } from "@/lib/types";
import { formatDateId } from "@/lib/utils";

export function GalleryModeration({
  eventSlug,
  eventName,
  eventThemeId,
}: {
  eventSlug: string;
  eventName: string;
  eventThemeId: ThemeId;
}) {
  const theme = themeById(eventThemeId);
  const storageKey = `kirakii-host-${eventSlug}`;

  const [passcode, setPasscode] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [photos, setPhotos] = useState<ModerationPhoto[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const photosRef = useRef(photos);
  photosRef.current = photos;

  async function loadPhotos(key: string, append = false) {
    if (append ? loadingMore : loading) return;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError(null);
    try {
      const lastPhoto = photos[photos.length - 1];
      const params = new URLSearchParams({
        eventSlug,
        moderate: "1",
        limit: "24",
      });
      if (append && lastPhoto) {
        params.set("before", lastPhoto.created_at);
        params.set("beforeId", lastPhoto.id);
      }
      const response = await fetch(`/api/photos?${params.toString()}`, {
        headers: { "x-host-passcode": key },
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        photos?: ModerationPhoto[];
        hasMore?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Gagal membuka mode host.");
      }
      setPhotos((current) =>
        append ? [...current, ...(payload.photos ?? [])] : (payload.photos ?? []),
      );
      setHasMore(Boolean(payload.hasMore));
      setPasscode(key);
      setUnlocked(true);
      try {
        sessionStorage.setItem(storageKey, key);
      } catch {
        // Storage bisa diblokir; mode host tetap aktif untuk sesi ini.
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Gagal membuka mode host.",
      );
      setUnlocked(false);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        // Abaikan.
      }
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  }

  async function refreshPhotoUrls(key: string) {
    const ids = photosRef.current.map((photo) => photo.id);
    if (ids.length === 0) return;

    try {
      const refreshed = new Map<string, ModerationPhoto>();
      for (let offset = 0; offset < ids.length; offset += 80) {
        const params = new URLSearchParams({
          eventSlug,
          moderate: "1",
          refresh: "1",
          photoIds: ids.slice(offset, offset + 80).join(","),
        });
        const response = await fetch(`/api/photos?${params.toString()}`, {
          headers: { "x-host-passcode": key },
          cache: "no-store",
        });
        if (!response.ok) return;
        const payload = (await response.json()) as {
          photos?: ModerationPhoto[];
        };
        for (const photo of payload.photos ?? []) refreshed.set(photo.id, photo);
      }
      const currentIds = new Set(refreshed.keys());
      setPhotos((current) =>
        current
          .filter((photo) => currentIds.has(photo.id))
          .map((photo) => ({ ...photo, ...refreshed.get(photo.id)! })),
      );
    } catch {
      // Link lama tetap berlaku sampai TTL habis; tombol muat ulang tersedia.
    }
  }

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = sessionStorage.getItem(storageKey);
    } catch {
      // Abaikan.
    }
    if (stored) void loadPhotos(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventSlug]);

  useEffect(() => {
    if (!unlocked || !passcode) return;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshPhotoUrls(passcode);
      }
    };
    const timer = setInterval(refreshIfVisible, 2 * 60_000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
    // refreshPhotoUrls uses current `photos`; keep refresh lifecycle tied to auth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, passcode, eventSlug]);

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!passcode.trim() || loading) return;
    void loadPhotos(passcode.trim());
  }

  function lockAgain() {
    setUnlocked(false);
    setPasscode("");
    setPhotos([]);
    setHasMore(false);
    setError(null);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Abaikan.
    }
  }

  async function toggleHidden(photo: ModerationPhoto) {
    if (actionId) return;
    const hidden = !photo.hidden_at;
    setActionId(photo.id);
    setError(null);
    try {
      const response = await fetch("/api/photos", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-host-passcode": passcode,
        },
        body: JSON.stringify({ eventSlug, photoId: photo.id, hidden }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Gagal memperbarui foto.");
      }
      setPhotos((current) =>
        current.map((item) =>
          item.id === photo.id
            ? {
                ...item,
                hidden_at: hidden ? new Date().toISOString() : null,
              }
            : item,
        ),
      );
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Gagal memperbarui foto.",
      );
    } finally {
      setActionId(null);
    }
  }

  async function deletePhoto(photo: ModerationPhoto) {
    if (actionId) return;
    if (
      !window.confirm(
        "Hapus permanen foto ini? File di penyimpanan juga akan dihapus.",
      )
    ) {
      return;
    }

    setActionId(photo.id);
    setError(null);
    try {
      const response = await fetch("/api/photos", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-host-passcode": passcode,
        },
        body: JSON.stringify({ eventSlug, photoId: photo.id }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        hidden?: boolean;
      };
      if (!response.ok) {
        if (payload.hidden) {
          setPhotos((current) =>
            current.map((item) =>
              item.id === photo.id
                ? { ...item, hidden_at: new Date().toISOString() }
                : item,
            ),
          );
        }
        throw new Error(payload.error ?? "Gagal menghapus foto.");
      }
      setPhotos((current) => current.filter((item) => item.id !== photo.id));
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Gagal menghapus foto.",
      );
    } finally {
      setActionId(null);
    }
  }

  const hiddenCount = photos.filter((photo) => photo.hidden_at).length;
  const galleryHref = `/e/${eventSlug}/gallery`;

  return (
    <main
      className="page-shell"
      style={themeCssVars(theme) as CSSProperties}
    >
      <Ambient theme={theme} />
      <div className="page-content">
        <header className="page-top">
          <div className="page-top__bar glass glass--nav">
            <div className="page-top__left">
              <Link
                href={galleryHref}
                className="icon-btn"
                aria-label="Kembali ke galeri"
              >
                <ArrowLeft />
              </Link>
              <Link href="/">
                <Logo />
              </Link>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href={galleryHref} className="btn btn--ghost btn--sm">
                <GalleryVerticalEnd />
                Galeri
              </Link>
              <Link
                href={`/e/${eventSlug}`}
                className="btn btn--primary btn--sm"
              >
                <Camera />
                Foto lagi
              </Link>
            </div>
          </div>
        </header>

        <div className="moderation-main">
          <div className="moderation-head">
            <span className="eyebrow">
              <ShieldCheck />
              Mode host
            </span>
            <h1 className="gallery-title">
              {eventName}
              <em>.</em>
            </h1>
            <p className="gallery-sub">
              Sembunyikan atau hapus foto dari galeri. Laporan tamu ditandai
              dengan ikon bendera.
            </p>
          </div>

          {!unlocked ? (
            <form
              className="moderation-login glass"
              onSubmit={handleSubmit}
            >
              <span className="moderation-login__icon">
                <Lock />
              </span>
              <h2 className="moderation-login__title">
                Masukkan passcode host
              </h2>
              <p className="moderation-login__copy">
                Passcode yang sama dengan pembuatan acara. Hanya host yang
                boleh menghapus atau menyembunyikan foto.
              </p>
              <input
                className="input"
                type="password"
                value={passcode}
                onChange={(changeEvent) =>
                  setPasscode(changeEvent.target.value)
                }
                placeholder="Passcode host"
                aria-label="Passcode host"
                autoComplete="current-password"
                required
              />
              {error && (
                <div className="form-error" role="alert">
                  <TriangleAlert />
                  {error}
                </div>
              )}
              <button
                type="submit"
                className="btn btn--primary btn--block"
                disabled={loading || !passcode.trim()}
              >
                {loading ? <Loader2 className="spin" /> : <Lock />}
                {loading ? "Membuka..." : "Buka mode host"}
              </button>
            </form>
          ) : (
            <>
              <div className="moderation-toolbar">
                <span className="moderation-toolbar__count">
                  {photos.length}
                  {hasMore ? "+" : ""} foto
                  {hiddenCount > 0 ? ` · ${hiddenCount} disembunyikan` : ""}
                </span>
                <div className="moderation-toolbar__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => void loadPhotos(passcode)}
                    disabled={loading || loadingMore || Boolean(actionId)}
                  >
                    {loading ? (
                      <Loader2 className="spin" />
                    ) : (
                      <RefreshCw />
                    )}
                    Muat ulang
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={lockAgain}
                  >
                    <LogOut />
                    Keluar
                  </button>
                </div>
              </div>

              {error && (
                <div className="form-error" role="alert">
                  <TriangleAlert />
                  {error}
                </div>
              )}

              {photos.length > 0 ? (
                <>
                <div className="moderation-grid">
                  {photos.map((photo) => {
                    const photoTheme = themeById(photo.theme);
                    const busy = actionId === photo.id;
                    return (
                      <article
                        key={photo.id}
                        className={`moderation-card glass${photo.hidden_at ? " is-hidden" : ""}`}
                      >
                        <div className="moderation-card__image">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photo.thumb_url ?? photo.url}
                            alt={`Photostrip ${photoTheme.name}`}
                            loading="lazy"
                          />
                        </div>
                        <div className="moderation-card__body">
                          <div className="moderation-card__meta">
                            <span>{formatDateId(new Date(photo.created_at))}</span>
                            <span>·</span>
                            <span>{LAYOUTS[photo.layout].name}</span>
                            <span>·</span>
                            <span>{photoTheme.name}</span>
                          </div>
                          <div className="moderation-card__badges">
                            {photo.hidden_at && (
                              <span className="moderation-badge">
                                <EyeOff />
                                Disembunyikan
                              </span>
                            )}
                            {photo.report_count > 0 && (
                              <span className="moderation-badge moderation-badge--report">
                                <Flag />
                                {photo.report_count} laporan
                              </span>
                            )}
                          </div>
                          <div className="moderation-card__actions">
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => void toggleHidden(photo)}
                              disabled={busy}
                            >
                              {busy ? (
                                <Loader2 className="spin" />
                              ) : photo.hidden_at ? (
                                <Eye />
                              ) : (
                                <EyeOff />
                              )}
                              {photo.hidden_at
                                ? "Tampilkan"
                                : "Sembunyikan"}
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm moderation-delete"
                              onClick={() => void deletePhoto(photo)}
                              disabled={busy}
                            >
                              <Trash2 />
                              Hapus
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {hasMore && (
                  <div className="gallery-more">
                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => void loadPhotos(passcode, true)}
                      disabled={loadingMore || Boolean(actionId)}
                    >
                      {loadingMore ? (
                        <Loader2 className="spin" />
                      ) : (
                        <RefreshCw />
                      )}
                      {loadingMore ? "Memuat foto..." : "Muat lebih banyak"}
                    </button>
                  </div>
                )}
                </>
              ) : (
                <div className="gallery-empty glass">
                  <span className="gallery-empty__icon">
                    <GalleryVerticalEnd />
                  </span>
                  <h2 className="gallery-empty__title">Belum ada foto.</h2>
                  <p className="gallery-empty__copy">
                    Foto yang disimpan tamu akan muncul di sini untuk
                    dimoderasi.
                  </p>
                  <Link href={galleryHref} className="btn btn--primary">
                    <GalleryVerticalEnd />
                    Buka galeri
                  </Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

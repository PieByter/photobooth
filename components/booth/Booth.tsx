"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import {
  Aperture,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Download,
  FlipHorizontal2,
  GalleryVerticalEnd,
  Images,
  LayoutGrid,
  Loader2,
  Lock,
  Maximize2,
  RectangleHorizontal,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
  Volume2,
  VolumeX,
  WandSparkles,
  X,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { Logo } from "@/components/Logo";
import { ThemeArt } from "@/components/ThemeArt";
import {
  FILTERS,
  FILTER_IDS,
  LAYOUT_IDS,
  LAYOUTS,
  stickerUrl,
  themeById,
  themeCssVars,
  THEMES,
  type FilterId,
  type LayoutId,
  type ThemeId,
} from "@/lib/themes";
import { renderStrip, downloadBlob, stripFilename } from "@/lib/render-strip";
import { shareOrDownload } from "@/lib/share";
import { playFinalTick, playShutter, playSparkle, playTick } from "@/lib/sfx";
import type { BoothEvent } from "@/lib/types";
import { bytesToSize, cn, sleep } from "@/lib/utils";

type CameraState = "idle" | "starting" | "ready" | "denied" | "unsupported";
type Phase = "setup" | "capturing" | "rendering" | "review";
type Sheet = "theme" | "filter" | null;

type Result = {
  blob: Blob;
  url: string;
  width: number;
  height: number;
};

type Toast = {
  id: number;
  message: string;
  tone: "success" | "error";
};

type PhotoResponse = {
  photo?: { id: string; url: string };
  error?: string;
};

const layoutIcons: Record<LayoutId, typeof GalleryVerticalEnd> = {
  strip: GalleryVerticalEnd,
  grid: LayoutGrid,
  single: RectangleHorizontal,
};

function captureFrame(video: HTMLVideoElement, mirror: boolean): string | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const width = 1600;
  const height = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#05070c";
  ctx.fillRect(0, 0, width, height);

  const sourceWidth = video.videoWidth;
  const sourceHeight = video.videoHeight;
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  const sourceX = (sourceWidth - cropWidth) / 2;
  const sourceY = (sourceHeight - cropHeight) / 2;

  ctx.save();
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    video,
    sourceX,
    sourceY,
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height,
  );
  ctx.restore();
  return canvas.toDataURL("image/jpeg", 0.94);
}

export function Booth({
  initialTheme,
  initialLayout,
  event = null,
}: {
  initialTheme: ThemeId;
  initialLayout: LayoutId;
  event?: BoothEvent | null;
}) {
  const [themeId, setThemeId] = useState<ThemeId>(event?.theme ?? initialTheme);
  const [layout, setLayout] = useState<LayoutId>(event?.layout ?? initialLayout);
  const [filter, setFilter] = useState<FilterId>(
    themeById(event?.theme ?? initialTheme).defaultFilter,
  );
  const [mirror, setMirror] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [camera, setCamera] = useState<CameraState>("idle");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [phase, setPhase] = useState<Phase>("setup");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [shotIndex, setShotIndex] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [shots, setShots] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const theme = themeById(themeId);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef(false);
  const renderTokenRef = useRef(0);
  const resultUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingStartRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const shotsNeeded = LAYOUTS[layout].shots;
  const galleryHref = event ? `/e/${event.slug}/gallery` : null;

  const themeVars = useMemo(
    () => themeCssVars(theme) as CSSProperties,
    [theme],
  );

  function showToast(message: string, tone: Toast["tone"] = "success") {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    return () => {
      abortRef.current = true;
      stopStream();
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    if (video.srcObject !== stream) {
      video.srcObject = stream;
      void video.play().catch(() => undefined);
    }
  }, [phase, camera]);

  useEffect(() => {
    if (phase !== "setup" || camera !== "ready" || !pendingStartRef.current) {
      return;
    }
    pendingStartRef.current = false;
    const timer = setTimeout(() => {
      if (videoRef.current) void startSession();
    }, 220);
    return () => clearTimeout(timer);
  }, [phase, camera]);

  useEffect(() => {
    if (!sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") setSheet(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sheet]);

  useEffect(() => {
    if (!zoomOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") setZoomOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [zoomOpen]);

  async function startCamera(nextFacing: "user" | "environment" = facing) {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCamera("unsupported");
      setCameraError(
        "Browser ini belum mendukung kamera. Kamu masih bisa mengunggah foto.",
      );
      return;
    }
    setCamera("starting");
    setCameraError(null);
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: nextFacing,
          width: { ideal: 1920 },
          height: { ideal: 1440 },
          aspectRatio: { ideal: 4 / 3 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setFacing(nextFacing);
      if (nextFacing === "environment") setMirror(false);
      setCamera("ready");
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => undefined);
      }
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setCameraError(
          "Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser, atau unggah foto dari perangkat.",
        );
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setCameraError(
          "Kamera tidak ditemukan. Kamu masih bisa mengunggah foto untuk membuat photostrip.",
        );
      } else {
        setCameraError(
          "Kamera belum bisa dinyalakan. Coba lagi, atau unggah foto dari perangkat.",
        );
      }
      setCamera("denied");
    }
  }

  function selectTheme(next: ThemeId) {
    if (event?.lockTheme && next !== themeId) return;
    setThemeId(next);
    setFilter(themeById(next).defaultFilter);
    setSheet(null);
    if (result) {
      clearResult();
      setPhase("setup");
    }
  }

  function selectLayout(next: LayoutId) {
    if (event?.lockLayout) return;
    setLayout(next);
    setSheet(null);
    if (result) {
      clearResult();
      setPhase("setup");
    }
  }

  function selectFilter(next: FilterId) {
    setFilter(next);
    setSheet(null);
    if (result) {
      clearResult();
      setPhase("setup");
    }
  }

  function clearResult() {
    setResult(null);
    setSavedUrl(null);
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }

  function cancelSession() {
    abortRef.current = true;
    setCountdown(null);
    setShotIndex(0);
    setPhase("setup");
  }

  async function startSession() {
    if (phase === "capturing" || phase === "rendering") return;
    if (camera !== "ready" || !videoRef.current) return;
    clearResult();
    setShots([]);
    setSavedUrl(null);
    setSheet(null);
    abortRef.current = false;
    setPhase("capturing");

    const needed = LAYOUTS[layout].shots;
    const captured: string[] = [];

    try {
      for (let index = 0; index < needed; index += 1) {
        if (abortRef.current) return;
        setShotIndex(index + 1);
        for (let tick = 3; tick >= 1; tick -= 1) {
          if (abortRef.current) return;
          setCountdown(tick);
          if (soundOn) {
            if (tick === 1) playFinalTick();
            else playTick();
          }
          await sleep(1000);
        }
        if (abortRef.current) return;
        setCountdown(null);
        const frame = captureFrame(videoRef.current, mirror);
        if (!frame) throw new Error("Kamera belum siap. Coba tunggu sebentar.");
        captured.push(frame);
        setShots([...captured]);
        setFlashKey((value) => value + 1);
        if (soundOn) playShutter();
        await sleep(820);
      }

      setShots(captured);
      await renderResult(captured);
    } catch (error) {
      setPhase("setup");
      setCountdown(null);
      showToast(
        error instanceof Error ? error.message : "Terjadi sesuatu saat memotret.",
        "error",
      );
    }
  }

  async function renderResult(
    shotList: string[],
    overrides?: { themeId?: ThemeId; layout?: LayoutId; filter?: FilterId },
  ) {
    const token = renderTokenRef.current + 1;
    renderTokenRef.current = token;
    setPhase("rendering");
    setCountdown(null);
    try {
      const output = await renderStrip({
        shots: shotList,
        theme: themeById(overrides?.themeId ?? themeId),
        layout: overrides?.layout ?? layout,
        filter: overrides?.filter ?? filter,
        eventName: event?.name ?? null,
      });
      if (renderTokenRef.current !== token) return;
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
      const url = URL.createObjectURL(output.blob);
      resultUrlRef.current = url;
      setResult({ ...output, url });
      setSavedUrl(null);
      setPhase("review");
      if (soundOn) playSparkle();
    } catch (error) {
      setPhase("setup");
      showToast(
        error instanceof Error ? error.message : "Gagal menyusun photostrip.",
        "error",
      );
    }
  }

  async function handleFiles(eventChange: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(eventChange.target.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    eventChange.target.value = "";
    if (files.length === 0) return;
    setSheet(null);
    setPhase("rendering");
    setCameraError(null);
    try {
      const dataUrls = await Promise.all(
        files.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(new Error("Gagal membaca foto."));
              reader.readAsDataURL(file);
            }),
        ),
      );
      const needed = LAYOUTS[layout].shots;
      const filled = Array.from({ length: needed }, (_, index) => dataUrls[index % dataUrls.length]);
      setShots(filled);
      clearResult();
      setSavedUrl(null);
      await renderResult(filled);
    } catch (error) {
      setPhase("setup");
      showToast(
        error instanceof Error ? error.message : "Gagal memproses foto.",
        "error",
      );
    }
  }

  async function handleDownload() {
    if (!result) return;
    downloadBlob(result.blob, stripFilename(theme, layout));
    showToast("Photostrip tersimpan ke perangkat.");
  }

  async function handleShare() {
    if (!result || sharing) return;
    setSharing(true);
    try {
      const outcome = await shareOrDownload({
        blob: result.blob,
        filename: stripFilename(theme, layout),
        title: `${theme.name} · KiraKira Photobooth`,
        text: "Photostrip dari KiraKira Photobooth ✨",
      });
      if (outcome === "downloaded") {
        showToast("Photostrip tersimpan ke perangkat.");
      }
    } catch {
      showToast("Belum bisa membagikan. Coba unduh saja, ya.", "error");
    } finally {
      setSharing(false);
    }
  }

  async function handleSaveToGallery() {
    if (!event || !result || uploading) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", result.blob, stripFilename(theme, layout));
      formData.append("eventSlug", event.slug);
      formData.append("theme", themeId);
      formData.append("layout", layout);
      const response = await fetch("/api/photos", {
        method: "POST",
        body: formData,
      });
      const payload = (await response.json().catch(() => ({}))) as PhotoResponse;
      if (!response.ok || !payload.photo) {
        throw new Error(payload.error ?? "Gagal menyimpan ke galeri.");
      }
      setSavedUrl(payload.photo.url);
      showToast("Tersimpan di galeri acara.");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Gagal menyimpan ke galeri.",
        "error",
      );
    } finally {
      setUploading(false);
    }
  }

  function retrySession() {
    if (camera === "ready") {
      if (phase === "review") {
        clearResult();
        pendingStartRef.current = true;
        setPhase("setup");
      } else {
        void startSession();
      }
      return;
    }
    if (shots.length > 0) {
      fileInputRef.current?.click();
      return;
    }
    if (camera === "idle" || camera === "denied" || camera === "unsupported") {
      void startCamera(facing);
      return;
    }
    fileInputRef.current?.click();
  }

  function handleShutterPointer(event: ReactPointerEvent<HTMLButtonElement>) {
    if (phase !== "setup" || camera !== "ready") return;
    event.currentTarget.blur();
    void startSession();
  }

  function onCameraSwitch() {
    const next = facing === "user" ? "environment" : "user";
    void startCamera(next);
  }

  const cameraReady = camera === "ready";
  const captureOverlay = phase === "capturing" && countdown !== null;

  return (
    <main className="booth-shell" style={themeVars}>
      <div key={theme.id} className="booth-ambient">
        <Ambient theme={theme} />
      </div>

      <div className="booth-ui">
        <header className="booth-top">
          <div className="booth-top__bar glass glass--nav">
            <div className="booth-top__left">
              <Link href="/" className="icon-btn" aria-label="Kembali ke beranda">
                <ArrowLeft />
              </Link>
              <Link href="/" className="booth-brand">
                <Logo compact />
              </Link>
              {event ? (
                <div className="booth-event">
                  <span className="booth-event__dot" />
                  <span className="booth-event__name">{event.name}</span>
                  {galleryHref && (
                    <Link href={galleryHref} className="booth-event__link">
                      Galeri
                    </Link>
                  )}
                </div>
              ) : (
                <div className="booth-event">
                  <span className="booth-event__dot" />
                  <span className="booth-event__name">Studio bebas</span>
                </div>
              )}
            </div>
            <div className="booth-top__right">
              <button
                type="button"
                className={cn("icon-btn", soundOn && "is-on")}
                onClick={() => setSoundOn((value) => !value)}
                aria-label={soundOn ? "Matikan suara" : "Nyalakan suara"}
                title={soundOn ? "Matikan suara" : "Nyalakan suara"}
              >
                {soundOn ? <Volume2 /> : <VolumeX />}
              </button>
              {galleryHref && (
                <Link
                  href={galleryHref}
                  className="icon-btn"
                  aria-label="Buka galeri acara"
                  title="Galeri acara"
                >
                  <Images />
                </Link>
              )}
            </div>
          </div>
        </header>

        <div className="booth-main">
          {phase === "review" && result ? (
            <div className="review">
              <div className="review__preview">
                <button
                  type="button"
                  className="review__image-btn"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Perbesar photostrip"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="review__image"
                    src={result.url}
                    alt={`Photostrip tema ${theme.name}`}
                  />
                  <span className="review__zoom-badge">
                    <Maximize2 />
                    Perbesar
                  </span>
                </button>
              </div>
              <aside className="review__panel glass">
                <span className="review__eyebrow">
                  <Sparkles />
                  Photostrip siap
                </span>
                <h1 className="review__title">
                  Cantik. Tinggal dibawa pulang.
                </h1>
                <p className="review__copy">
                  {LAYOUTS[layout].shots === 1
                    ? "Satu pose"
                    : `${LAYOUTS[layout].shots} pose`}{" "}
                  sudah dirangkai dengan bingkai {theme.name}. Unduh, bagikan,
                  atau simpan ke galeri acara.
                </p>
                <div className="review__meta">
                  <span className="review__chip">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={stickerUrl(theme.emoji)} alt="" />
                    {theme.name}
                  </span>
                  <span className="review__chip">{LAYOUTS[layout].name}</span>
                  <span className="review__chip">{FILTERS[filter].name}</span>
                  <span className="review__chip">{bytesToSize(result.blob.size)}</span>
                </div>

                <div className="review__actions">
                  {event ? (
                    savedUrl ? (
                      <Link href={galleryHref ?? "#"} className="btn btn--primary btn--block">
                        <GalleryVerticalEnd />
                        Lihat galeri acara
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--primary btn--block"
                        onClick={() => void handleSaveToGallery()}
                        disabled={uploading}
                      >
                        {uploading ? <Loader2 className="spin" /> : <CheckCircle2 />}
                        {uploading ? "Menyimpan..." : "Simpan ke galeri"}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      className="btn btn--primary btn--block"
                      onClick={() => void handleDownload()}
                    >
                      <Download />
                      Unduh photostrip
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn--light btn--block"
                    onClick={() => void (event ? handleDownload() : handleShare())}
                  >
                    {event ? <Download /> : <Share2 />}
                    {event ? "Unduh ke perangkat" : "Bagikan"}
                  </button>

                  <button
                    type="button"
                    className="btn btn--ghost btn--block"
                    onClick={retrySession}
                  >
                    <RotateCcw />
                    Ulangi pose
                  </button>
                </div>

                {event && savedUrl && (
                  <div className="review__saved" style={{ marginTop: 14 }}>
                    <CheckCircle2 />
                    Foto ini sudah masuk galeri acara.
                  </div>
                )}

                <p className="review__note">
                  <ShieldCheck />
                  Foto hanya diunggah kalau kamu menekan simpan. File asli tetap
                  di perangkatmu.
                </p>

                <button
                  type="button"
                  className="upload-link"
                  style={{ marginTop: 14 }}
                  onClick={() => {
                    clearResult();
                    setPhase("setup");
                  }}
                >
                  <X />
                  Ganti tema atau mulai dari awal
                </button>
              </aside>
            </div>
          ) : (
            <div className="booth-stage">
              <div className="camera-frame">
                <div className="camera-frame__inner">
                  <video
                    ref={videoRef}
                    className={cn("camera-video", mirror && "is-mirrored")}
                    style={{ filter: FILTERS[filter].css }}
                    aria-label="Pratinjau kamera"
                    muted
                    autoPlay
                    playsInline
                  />
                  {cameraReady && (
                    <>
                      <div className="camera-vignette" />
                      <div className="camera-grain" />
                      <div className="stage-top">
                        <span className="live-chip">
                          <span className="live-dot" />
                          Live
                        </span>
                        <div className="stage-tools">
                          <div
                            className="layout-switch"
                            role="group"
                            aria-label="Pilih layout photostrip"
                          >
                            {LAYOUT_IDS.map((id) => {
                              const Icon = layoutIcons[id];
                              const locked = Boolean(event?.lockLayout);
                              return (
                                <button
                                  key={id}
                                  type="button"
                                  className={cn("layout-btn", layout === id && "is-active")}
                                  onClick={() => selectLayout(id)}
                                  disabled={(locked && layout !== id) || phase !== "setup"}
                                  aria-label={`Layout ${LAYOUTS[id].name}`}
                                  title={
                                    locked
                                      ? "Layout dikunci oleh host"
                                      : `${LAYOUTS[id].name} · ${LAYOUTS[id].hint}`
                                  }
                                >
                                  <Icon />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      <span className="hint-chip">
                        {phase === "capturing"
                          ? `Pose ${Math.max(shotIndex, 1)} dari ${shotsNeeded}`
                          : `Siap? Tekan tombol · ${shotsNeeded} pose · 3 detik per pose`}
                      </span>
                    </>
                  )}

                  {!cameraReady && (
                    <div className="stage-poster">
                      <span className="stage-poster__icon">
                        {camera === "denied" || camera === "unsupported" ? (
                          <CameraOff />
                        ) : (
                          <Camera />
                        )}
                      </span>
                      <h1 className="stage-poster__title">
                        {camera === "starting"
                          ? "Menyiapkan kamera..."
                          : camera === "denied" || camera === "unsupported"
                            ? "Kamera belum aktif"
                            : "Nyalakan kamera, mulai berpose."}
                      </h1>
                      <p className="stage-poster__copy">
                        {cameraError ??
                          (camera === "starting"
                            ? "Izinkan akses kamera kalau browser bertanya."
                            : `Kami butuh izin kamera untuk menangkap ${shotsNeeded} pose. Kamu juga bisa mengunggah foto kalau kamera tidak tersedia.`)}
                      </p>
                      <div className="stage-poster__actions">
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => void startCamera(facing)}
                          disabled={camera === "starting"}
                        >
                          {camera === "starting" ? (
                            <Loader2 className="spin" />
                          ) : (
                            <Camera />
                          )}
                          {camera === "starting"
                            ? "Menyalakan..."
                            : camera === "denied" || camera === "unsupported"
                              ? "Coba lagi"
                              : "Nyalakan kamera"}
                        </button>
                        <button
                          type="button"
                          className="upload-link"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload />
                          Unggah foto
                        </button>
                      </div>
                      <p className="stage-poster__note">
                        Kamera hanya aktif di perangkatmu. Tidak ada rekaman yang
                        dikirim otomatis.
                      </p>
                    </div>
                  )}

                  {captureOverlay && (
                    <div className="countdown" role="status" aria-live="assertive">
                      <div className="countdown__ring">
                        <div className="countdown__value" key={countdown}>
                          {countdown}
                        </div>
                        <span className="countdown__label">Bersiap</span>
                      </div>
                      <span className="countdown__caption">
                        Pose {shotIndex} dari {shotsNeeded}
                      </span>
                      <button
                        type="button"
                        className="countdown__cancel upload-link"
                        onClick={cancelSession}
                      >
                        <X />
                        Batal
                      </button>
                    </div>
                  )}

                  {flashKey > 0 && <div className="flash" key={flashKey} />}

                  {phase === "rendering" && (
                    <div className="render-screen">
                      <span className="spinner spinner--lg" />
                      <p className="render-screen__title">Menyusun kilau...</p>
                      <p className="render-screen__copy">
                        Merangkai pose dengan tema {theme.name}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <p className="booth-privacy">
                <ShieldCheck />
                Kamera hanya aktif di perangkatmu. Foto diunggah hanya saat kamu
                menyimpannya.
              </p>
              {event?.welcome && (
                <p className="booth-privacy" style={{ marginTop: 6 }}>
                  <Sparkles />
                  {event.welcome}
                </p>
              )}
            </div>
          )}
        </div>

        {phase !== "review" && (
          <div className="booth-dock" role="toolbar" aria-label="Kontrol photobooth">
            <button
              type="button"
              className="dock-btn"
              onClick={() => setSheet("theme")}
              title="Ganti tema"
              disabled={phase !== "setup"}
            >
              <span className="dock-btn__icon">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stickerUrl(theme.emoji)} alt="" />
              </span>
              <span className="dock-btn__label">
                <small>Tema</small>
                {theme.name}
              </span>
              {event?.lockTheme && <Lock size={12} />}
            </button>
            <button
              type="button"
              className="dock-btn"
              onClick={() => setSheet("filter")}
              title="Ganti warna"
              disabled={phase !== "setup"}
            >
              <span className="dock-btn__icon">
                <WandSparkles />
              </span>
              <span className="dock-btn__label">
                <small>Warna</small>
                {FILTERS[filter].name}
              </span>
            </button>
            <span className="dock-divider" />
            <button
              type="button"
              className={cn("dock-btn dock-btn--icon", mirror && "is-on")}
              onClick={() => setMirror((value) => !value)}
              aria-label={mirror ? "Matikan mirror" : "Nyalakan mirror"}
              title="Mirror"
              disabled={!cameraReady || phase !== "setup"}
            >
              <FlipHorizontal2 />
            </button>
            <button
              type="button"
              className="dock-btn dock-btn--icon"
              onClick={onCameraSwitch}
              aria-label="Ganti kamera depan atau belakang"
              title="Ganti kamera"
              disabled={!cameraReady || phase !== "setup"}
            >
              <Aperture />
            </button>
            <button
              type="button"
              className={cn(
                "shutter",
                (phase !== "setup" || !cameraReady) && "shutter--busy",
              )}
              onClick={handleShutterPointer}
              disabled={phase !== "setup" || !cameraReady}
              aria-label="Mulai memotret"
            >
              <span className="shutter__ring" />
              <span className="shutter__core" />
            </button>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(value) => void handleFiles(value)}
      />

      {sheet && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            className={cn("sheet glass glass--deep", sheet === "filter" && "sheet--filters")}
            role="dialog"
            aria-modal="true"
            aria-label={sheet === "theme" ? "Pilih tema" : "Pilih filter"}
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          >
            <div className="sheet__head">
              <div>
                <h2 className="sheet__title">
                  {sheet === "theme" ? "Pilih suasana" : "Pilih warna"}
                </h2>
                <p className="sheet__copy">
                  {sheet === "theme"
                    ? event?.lockTheme
                      ? "Tema acara ini dikunci oleh host. Kamu tetap bisa memilih layout dan warna."
                      : "Tema mengubah palet, stiker, dan bingkai photostrip secara langsung."
                    : "Filter diterapkan ke foto dan ke hasil akhir. Pilih yang paling cocok dengan cahayamu."}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn sheet__close"
                onClick={() => setSheet(null)}
                aria-label="Tutup"
              >
                <X />
              </button>
            </div>

            {sheet === "theme" ? (
              <div className="theme-picker">
                {THEMES.map((item) => {
                  const active = item.id === themeId;
                  const locked = Boolean(event?.lockTheme) && !active;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cn(
                        "theme-tile",
                        active && "is-active",
                        locked && "is-locked",
                      )}
                      onClick={() => selectTheme(item.id)}
                      disabled={locked}
                      aria-pressed={active}
                    >
                      <span className="theme-tile__art">
                        <ThemeArt theme={item} />
                      </span>
                      <span className="theme-tile__meta">
                        <span className="theme-tile__name">{item.name}</span>
                        <span className="theme-tile__check">
                          <Check />
                        </span>
                      </span>
                      {locked && (
                        <span className="theme-tile__lock">
                          <Lock />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="filter-picker">
                {FILTER_IDS.map((id) => {
                  const active = id === filter;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={cn("filter-tile", active && "is-active")}
                      onClick={() => selectFilter(id)}
                      aria-pressed={active}
                    >
                      <span className="filter-tile__photo">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/demo/demo-2.jpg"
                          alt=""
                          style={{ filter: FILTERS[id].css }}
                        />
                      </span>
                      <span className="filter-tile__name">{FILTERS[id].name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {zoomOpen && result && (
        <div
          className="zoom"
          role="dialog"
          aria-modal="true"
          aria-label="Photostrip diperbesar"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            className="icon-btn zoom__close"
            onClick={() => setZoomOpen(false)}
            aria-label="Tutup pratinjau"
          >
            <X />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="zoom__image"
            src={result.url}
            alt={`Photostrip tema ${theme.name}`}
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          />
          <span className="zoom__hint">Ketuk di luar foto untuk menutup</span>
        </div>
      )}

      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span className={cn("toast__icon", toast.tone === "error" && "toast__icon--error")}>
            {toast.tone === "error" ? <TriangleAlert /> : <Check />}
          </span>
          {toast.message}
        </div>
      )}
    </main>
  );
}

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
  CloudOff,
  Download,
  FlipHorizontal2,
  GalleryVerticalEnd,
  ImagePlus,
  Images,
  Loader2,
  Lock,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Timer,
  TriangleAlert,
  Upload,
  Volume2,
  VolumeX,
  WandSparkles,
  X,
} from "lucide-react";

import { Ambient } from "@/components/Ambient";
import { LAYOUT_ICONS } from "@/components/layoutIcons";
import { Logo } from "@/components/Logo";
import { ThemeArt } from "@/components/ThemeArt";
import { useFocusTrap } from "@/components/useFocusTrap";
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
import {
  enqueueUpload,
  flushQueuedUploads,
  UPLOAD_FAILED_EVENT,
  UPLOAD_FLUSHED_EVENT,
  type UploadFailedDetail,
  type UploadFlushedDetail,
} from "@/lib/offline-uploads";
import { shareOrDownload } from "@/lib/share";
import { playFinalTick, playShutter, playSparkle, playTick } from "@/lib/sfx";
import type { BoothEvent } from "@/lib/types";
import { bytesToSize, cn, sleep } from "@/lib/utils";

type CameraState = "idle" | "starting" | "ready" | "denied" | "unsupported";
type Phase = "setup" | "capturing" | "rendering" | "review";
type Sheet = "theme" | "filter" | "layout" | null;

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

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Gagal membaca foto."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Format foto tidak didukung."));
    image.src = src;
  });
}

async function normalizeUploadImage(file: File): Promise<string> {
  const source = await readFileAsDataUrl(file);
  const image = await loadImageElement(source);
  const width = 1600;
  const height = 1200;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Browser tidak mendukung pemrosesan foto.");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#05070c";
  ctx.fillRect(0, 0, width, height);

  const scale = Math.max(width / image.width, height / image.height);
  const cropWidth = width / scale;
  const cropHeight = height / scale;
  const sourceX = (image.width - cropWidth) / 2;
  const sourceY = (image.height - cropHeight) / 2;
  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    cropWidth,
    cropHeight,
    0,
    0,
    width,
    height,
  );
  return canvas.toDataURL("image/jpeg", 0.92);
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
  const [countdownSeconds, setCountdownSeconds] = useState<3 | 5 | 10>(3);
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
  const [queuedUpload, setQueuedUpload] = useState(false);
  const [retryingQueue, setRetryingQueue] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [draftShots, setDraftShots] = useState<Array<string | null>>([]);
  const [preparingUpload, setPreparingUpload] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [retakeIndex, setRetakeIndex] = useState<number | null>(null);
  const [retaking, setRetaking] = useState<number | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const theme = themeById(themeId);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const LayoutIcon = LAYOUT_ICONS[layout];

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef(false);
  const renderTokenRef = useRef(0);
  const resultUrlRef = useRef<string | null>(null);
  const queuedUploadIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const retakeInputRef = useRef<HTMLInputElement>(null);
  const retakeSlotRef = useRef<number | null>(null);
  const retakeIndexRef = useRef<number | null>(null);
  const retakeBusyRef = useRef(false);
  const uploadModeRef = useRef<"single" | "multi">("multi");
  const uploadSlotRef = useRef(0);
  const lastSourceRef = useRef<"camera" | "upload" | null>(null);
  const pendingStartRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const uploadSheetRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);

  const shotsNeeded = LAYOUTS[layout].shots;
  const uploadFilledCount = draftShots.filter(Boolean).length;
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

  function setRetakeTarget(index: number | null) {
    retakeIndexRef.current = index;
    setRetakeIndex(index);
  }

  async function waitForVideoReady(timeoutMs = 4000) {
    const startedAt = Date.now();
    while (Date.now() - startedAt < timeoutMs) {
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0) return;
      await sleep(80);
    }
    throw new Error("Kamera belum siap. Coba lagi sebentar.");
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
    if (!uploadOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") setUploadOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [uploadOpen]);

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

  useFocusTrap(Boolean(sheet), sheetRef);
  useFocusTrap(uploadOpen, uploadSheetRef);
  useFocusTrap(zoomOpen, zoomRef);

  useEffect(() => {
    const eventSlug = event?.slug;
    if (!eventSlug) return;

    function onFlushed(flushEvent: Event) {
      const detail = (flushEvent as CustomEvent<UploadFlushedDetail>).detail;
      if (
        !detail ||
        detail.eventSlug !== eventSlug ||
        detail.queueId !== queuedUploadIdRef.current
      ) {
        return;
      }
      queuedUploadIdRef.current = null;
      setSavedUrl(detail.photo?.url ?? "offline-upload");
      setQueuedUpload(false);
      showToast("Foto yang tertunda sudah masuk galeri acara.");
    }

    function onFailed(flushEvent: Event) {
      const detail = (flushEvent as CustomEvent<UploadFailedDetail>).detail;
      if (
        !detail ||
        detail.eventSlug !== eventSlug ||
        detail.queueId !== queuedUploadIdRef.current
      ) {
        return;
      }
      queuedUploadIdRef.current = null;
      setQueuedUpload(false);
      showToast(detail.error, "error");
    }

    window.addEventListener(UPLOAD_FLUSHED_EVENT, onFlushed);
    window.addEventListener(UPLOAD_FAILED_EVENT, onFailed);
    return () => {
      window.removeEventListener(UPLOAD_FLUSHED_EVENT, onFlushed);
      window.removeEventListener(UPLOAD_FAILED_EVENT, onFailed);
    };
  }, [event?.slug]);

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
    setSheet(null);
    if (event?.lockLayout) return;
    setLayout(next);
    if (result) {
      clearResult();
      setPhase("setup");
    }
  }

  function cycleCountdown() {
    setCountdownSeconds((current) =>
      current === 3 ? 5 : current === 5 ? 10 : 3,
    );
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
    setQueuedUpload(false);
    queuedUploadIdRef.current = null;
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }

  function cancelSession() {
    abortRef.current = true;
    setCountdown(null);
    setShotIndex(0);
    if (retakeIndexRef.current !== null) {
      setRetakeTarget(null);
      setRetaking(null);
      setPhase("review");
      return;
    }
    setPhase("setup");
  }

  function openUploadSheet() {
    const needed = LAYOUTS[layout].shots;
    const existing =
      lastSourceRef.current === "upload" ? shots.slice(0, needed) : [];
    setDraftShots(
      Array.from({ length: needed }, (_, index) => existing[index] ?? null),
    );
    setSheet(null);
    setUploadOpen(true);
  }

  function pickUpload(slotIndex: number, mode: "single" | "multi") {
    const input = fileInputRef.current;
    if (!input) return;
    uploadModeRef.current = mode;
    uploadSlotRef.current = slotIndex;
    input.multiple = mode === "multi";
    input.value = "";
    input.click();
  }

  function removeDraft(index: number) {
    setDraftShots((current) =>
      current.map((value, itemIndex) => (itemIndex === index ? null : value)),
    );
  }

  function useFirstForAll() {
    setDraftShots((current) => {
      const first = current.find(Boolean);
      if (!first) return current;
      return current.map(() => first);
    });
  }

  async function createFromUploads() {
    const ready = draftShots.slice(0, shotsNeeded);
    if (ready.length < shotsNeeded || ready.some((value) => !value)) return;
    const urls = ready.filter((value): value is string => Boolean(value));
    setUploadOpen(false);
    setShots(urls);
    lastSourceRef.current = "upload";
    clearResult();
    await renderResult(urls);
  }

  async function startSession() {
    if (phase === "capturing" || phase === "rendering") return;
    if (camera !== "ready" || !videoRef.current) return;
    clearResult();
    setShots([]);
    setSavedUrl(null);
    setSheet(null);
    setRetakeTarget(null);
    setRetaking(null);
    lastSourceRef.current = "camera";
    abortRef.current = false;
    setPhase("capturing");

    const needed = LAYOUTS[layout].shots;
    const captured: string[] = [];

    try {
      for (let index = 0; index < needed; index += 1) {
        if (abortRef.current) return;
        setShotIndex(index + 1);
        for (let tick: number = countdownSeconds; tick >= 1; tick -= 1) {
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
    fallbackPhase: Phase = "setup",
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
      setQueuedUpload(false);
      queuedUploadIdRef.current = null;
      setPhase("review");
      if (soundOn) playSparkle();
    } catch (error) {
      setPhase(fallbackPhase);
      showToast(
        error instanceof Error ? error.message : "Gagal menyusun photostrip.",
        "error",
      );
    }
  }

  function pickRetakeFile(index: number) {
    if (retakeBusyRef.current) return;
    const input = retakeInputRef.current;
    if (!input) return;
    retakeSlotRef.current = index;
    input.value = "";
    input.click();
  }

  async function handleRetakeFile(changeEvent: ChangeEvent<HTMLInputElement>) {
    const file = changeEvent.target.files?.[0];
    changeEvent.target.value = "";
    const index = retakeSlotRef.current;
    retakeSlotRef.current = null;
    if (!file || index === null) return;
    if (!file.type.startsWith("image/")) {
      showToast("Pilih file gambar (JPG, PNG, atau WebP).", "error");
      return;
    }
    if (retakeBusyRef.current) return;

    retakeBusyRef.current = true;
    setRetaking(index);
    const wasSaved = Boolean(savedUrl);
    try {
      const dataUrl = await normalizeUploadImage(file);
      const updated = shots.map((shot, itemIndex) =>
        itemIndex === index ? dataUrl : shot,
      );
      setShots(updated);
      await renderResult(updated, undefined, "review");
      if (wasSaved) {
        showToast("Pose diganti. Simpan ulang ke galeri untuk memperbarui.");
      }
    } catch (error) {
      setPhase("review");
      showToast(
        error instanceof Error ? error.message : "Gagal mengganti pose.",
        "error",
      );
    } finally {
      retakeBusyRef.current = false;
      setRetaking(null);
    }
  }

  async function retakeWithCamera(index: number) {
    if (retakeBusyRef.current) return;
    if (camera !== "ready") {
      pickRetakeFile(index);
      return;
    }

    retakeBusyRef.current = true;
    setRetakeTarget(index);
    setRetaking(index);
    abortRef.current = false;
    setSheet(null);
    setPhase("capturing");
    setShotIndex(index + 1);
    const wasSaved = Boolean(savedUrl);

    try {
      await waitForVideoReady();
      for (let tick: number = countdownSeconds; tick >= 1; tick -= 1) {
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
      const frame = captureFrame(videoRef.current!, mirror);
      if (!frame) throw new Error("Kamera belum siap. Coba lagi.");
      const updated = shots.map((shot, itemIndex) =>
        itemIndex === index ? frame : shot,
      );
      setShots(updated);
      setFlashKey((value) => value + 1);
      if (soundOn) playShutter();
      await sleep(650);
      await renderResult(updated, undefined, "review");
      if (wasSaved) {
        showToast("Pose diganti. Simpan ulang ke galeri untuk memperbarui.");
      }
    } catch (error) {
      if (!abortRef.current) {
        setPhase("review");
        showToast(
          error instanceof Error ? error.message : "Gagal memotret ulang.",
          "error",
        );
      }
    } finally {
      retakeBusyRef.current = false;
      setRetaking(null);
      setRetakeTarget(null);
    }
  }

  function startRetake(index: number) {
    if (phase !== "review" || !result || retakeBusyRef.current) return;
    if (camera === "ready" && lastSourceRef.current === "camera") {
      void retakeWithCamera(index);
      return;
    }
    pickRetakeFile(index);
  }

  async function handleFiles(eventChange: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(eventChange.target.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    eventChange.target.value = "";
    if (files.length === 0) {
      showToast("Pilih file gambar (JPG, PNG, atau WebP).", "error");
      return;
    }

    const needed = LAYOUTS[layout].shots;
    const chosen = files.slice(0, needed);
    setPreparingUpload(true);
    setCameraError(null);
    try {
      const dataUrls = await Promise.all(chosen.map(normalizeUploadImage));
      if (uploadModeRef.current === "multi") {
        setDraftShots((current) =>
          Array.from(
            { length: needed },
            (_, index) => dataUrls[index] ?? current[index] ?? null,
          ),
        );
      } else {
        const target = Math.min(uploadSlotRef.current, needed - 1);
        setDraftShots((current) => {
          const next = Array.from(
            { length: needed },
            (_, index) => current[index] ?? null,
          );
          next[target] = dataUrls[0];
          return next;
        });
      }
      if (files.length > needed) {
        showToast(`Maksimal ${needed} foto. Foto pertama sudah dipakai.`);
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Gagal memproses foto.",
        "error",
      );
    } finally {
      setPreparingUpload(false);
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

  async function queueCurrentStrip() {
    if (!event || !result) return;
    const queued = await enqueueUpload({
      eventSlug: event.slug,
      theme: themeId,
      layout,
      filename: stripFilename(theme, layout),
      blob: result.blob,
    });
    queuedUploadIdRef.current = queued.id;
    setQueuedUpload(true);
    setSavedUrl(null);
    showToast("Tersimpan di perangkat. Akan diunggah otomatis saat online.");
  }

  function shouldQueueStatus(status: number) {
    return status >= 500 || status === 408 || status === 429;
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
      if (!response.ok) {
        if (shouldQueueStatus(response.status)) {
          await queueCurrentStrip();
          return;
        }
        throw new Error(payload.error ?? "Gagal menyimpan ke galeri.");
      }
      if (!payload.photo) {
        throw new Error(payload.error ?? "Gagal menyimpan ke galeri.");
      }
      setSavedUrl(payload.photo.url);
      setQueuedUpload(false);
      showToast("Tersimpan di galeri acara.");
    } catch (error) {
      const offline = !navigator.onLine || error instanceof TypeError;
      if (offline) {
        try {
          await queueCurrentStrip();
          return;
        } catch (queueError) {
          showToast(
            queueError instanceof Error
              ? queueError.message
              : "Gagal menyimpan antrean offline.",
            "error",
          );
          return;
        }
      }
      showToast(
        error instanceof Error ? error.message : "Gagal menyimpan ke galeri.",
        "error",
      );
    } finally {
      setUploading(false);
    }
  }

  async function retryQueuedUpload() {
    if (retryingQueue) return;
    setRetryingQueue(true);
    try {
      const result = await flushQueuedUploads();
      if (!navigator.onLine) {
        showToast("Masih offline. Foto tetap tersimpan di perangkat.", "error");
      } else if (result.remaining > 0) {
        showToast("Belum bisa mengunggah. Coba lagi sebentar.", "error");
      }
    } catch {
      showToast(
        "Belum bisa mengunggah. Foto tetap tersimpan di perangkat.",
        "error",
      );
    } finally {
      setRetryingQueue(false);
    }
  }

  function retrySession() {
    if (lastSourceRef.current === "upload") {
      if (phase === "review") {
        clearResult();
        setPhase("setup");
      }
      openUploadSheet();
      return;
    }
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
    if (camera === "idle" || camera === "denied" || camera === "unsupported") {
      void startCamera(facing);
      return;
    }
    openUploadSheet();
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
  const captureLabel =
    retakeIndex !== null
      ? `Ganti pose ${retakeIndex + 1} dari ${shotsNeeded}`
      : `Pose ${Math.max(shotIndex, 1)} dari ${shotsNeeded}`;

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
                  atau simpan ke galeri acara. Ketuk salah satu pose untuk
                  menggantinya.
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

                <div className="review__poses">
                  <div className="review__poses-head">
                    <span>Pose</span>
                    <span>Ketuk untuk ganti</span>
                  </div>
                  <div
                    className={cn(
                      "review__pose-grid",
                      shotsNeeded === 1 && "review__pose-grid--single",
                      shotsNeeded === 3 && "review__pose-grid--three",
                      shotsNeeded === 6 && "review__pose-grid--six",
                    )}
                  >
                    {shots.slice(0, shotsNeeded).map((shot, index) => (
                      <button
                        key={index}
                        type="button"
                        className="review__pose"
                        onClick={() => startRetake(index)}
                        disabled={retaking !== null || uploading}
                        aria-label={`Ganti pose ${index + 1}`}
                        title={
                          camera === "ready" && lastSourceRef.current === "camera"
                            ? `Foto ulang pose ${index + 1} dengan kamera`
                            : `Ganti foto pose ${index + 1} dari perangkat`
                        }
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={shot} alt={`Pose ${index + 1}`} />
                        <span className="review__pose-overlay">
                          {retaking === index ? (
                            <Loader2 className="spin" />
                          ) : (
                            <RotateCcw />
                          )}
                          {retaking === index ? "Memproses..." : "Ganti"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="review__actions">
                  {event ? (
                    savedUrl ? (
                      <Link href={galleryHref ?? "#"} className="btn btn--primary btn--block">
                        <GalleryVerticalEnd />
                        Lihat galeri acara
                      </Link>
                    ) : queuedUpload ? (
                      <div className="review__queued" role="status">
                        <CloudOff />
                        <div className="review__queued-copy">
                          <strong>Menunggu koneksi.</strong>
                          <span>
                            Foto tersimpan di perangkat dan akan diunggah
                            otomatis saat online.
                          </span>
                        </div>
                        <button
                          type="button"
                          className="upload-link"
                          onClick={() => void retryQueuedUpload()}
                          disabled={retryingQueue}
                        >
                          {retryingQueue ? (
                            <Loader2 className="spin" />
                          ) : (
                            <RefreshCw />
                          )}
                          {retryingQueue ? "Mencoba..." : "Coba lagi"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--primary btn--block"
                        onClick={() => void handleSaveToGallery()}
                        disabled={uploading || retaking !== null}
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
                    disabled={retaking !== null || uploading}
                  >
                    {event ? <Download /> : <Share2 />}
                    {event ? "Unduh ke perangkat" : "Bagikan"}
                  </button>

                  <button
                    type="button"
                    className="btn btn--ghost btn--block"
                    onClick={retrySession}
                    disabled={retaking !== null || uploading}
                  >
                    <RotateCcw />
                    Ulangi semua pose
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
                          <button
                            type="button"
                            className="stage-chip"
                            onClick={cycleCountdown}
                            disabled={phase !== "setup"}
                            aria-label={`Timer pose ${countdownSeconds} detik. Ketuk untuk mengubah.`}
                            title="Timer pose"
                          >
                            <Timer />
                            <span>{countdownSeconds}s</span>
                          </button>
                          <button
                            type="button"
                            className="stage-chip"
                            onClick={() => setSheet("layout")}
                            disabled={phase !== "setup"}
                            aria-label={`Layout ${LAYOUTS[layout].name}. Ketuk untuk mengganti.`}
                            title={
                              event?.lockLayout
                                ? "Layout dikunci oleh host"
                                : "Ganti layout"
                            }
                          >
                            <LayoutIcon />
                            <span>{LAYOUTS[layout].name}</span>
                            {event?.lockLayout && <Lock />}
                          </button>
                          <button
                            type="button"
                            className="stage-icon-btn"
                            onClick={openUploadSheet}
                            disabled={phase !== "setup"}
                            aria-label={`Unggah ${shotsNeeded} foto`}
                            title="Unggah foto"
                          >
                            <ImagePlus />
                          </button>
                        </div>
                      </div>
                      <span className="hint-chip">
                        {phase === "capturing"
                          ? captureLabel
                          : `Siap? Tekan tombol · ${shotsNeeded} pose · ${countdownSeconds} detik per pose`}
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
                            : `Kami butuh izin kamera untuk menangkap ${shotsNeeded} pose. Kamu juga bisa mengunggah ${shotsNeeded} foto kalau kamera tidak tersedia.`)}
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
                          onClick={openUploadSheet}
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
                        {captureLabel}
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
            {!cameraReady ? (
              <button
                type="button"
                className="dock-btn"
                onClick={() => setSheet("layout")}
                title={
                  event?.lockLayout
                    ? "Layout dikunci oleh host"
                    : "Ganti layout"
                }
                disabled={phase !== "setup"}
              >
                <span className="dock-btn__icon">
                  <LayoutIcon />
                </span>
                <span className="dock-btn__label">
                  <small>Layout</small>
                  {LAYOUTS[layout].name}
                </span>
                {event?.lockLayout && <Lock size={12} />}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={cn("dock-btn dock-btn--icon", mirror && "is-on")}
                  onClick={() => setMirror((value) => !value)}
                  aria-label={mirror ? "Matikan mirror" : "Nyalakan mirror"}
                  title="Mirror"
                  disabled={phase !== "setup"}
                >
                  <FlipHorizontal2 />
                </button>
                <button
                  type="button"
                  className="dock-btn dock-btn--icon"
                  onClick={onCameraSwitch}
                  aria-label="Ganti kamera depan atau belakang"
                  title="Ganti kamera"
                  disabled={phase !== "setup"}
                >
                  <Aperture />
                </button>
              </>
            )}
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

      <input
        ref={retakeInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(value) => void handleRetakeFile(value)}
      />

      {sheet && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setSheet(null)}
        >
          <div
            ref={sheetRef}
            className={cn("sheet glass glass--deep", sheet === "filter" && "sheet--filters")}
            role="dialog"
            aria-modal="true"
            aria-label={
              sheet === "theme"
                ? "Pilih tema"
                : sheet === "filter"
                  ? "Pilih filter"
                  : "Pilih layout"
            }
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          >
            <div className="sheet__head">
              <div>
                <h2 className="sheet__title">
                  {sheet === "theme"
                    ? "Pilih suasana"
                    : sheet === "filter"
                      ? "Pilih warna"
                      : "Pilih layout"}
                </h2>
                <p className="sheet__copy">
                  {sheet === "theme"
                    ? event?.lockTheme
                      ? "Tema acara ini dikunci oleh host. Kamu tetap bisa memilih layout dan warna."
                      : "Tema mengubah palet, stiker, dan bingkai photostrip secara langsung."
                    : sheet === "filter"
                      ? "Filter diterapkan ke foto dan ke hasil akhir. Pilih yang paling cocok dengan cahayamu."
                      : event?.lockLayout
                        ? "Layout acara ini dikunci oleh host."
                        : "Pilih jumlah pose dan bentuk photostrip. Layout baru berlaku untuk sesi berikutnya."}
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
            ) : sheet === "filter" ? (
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
            ) : (
              <div className="layout-picker">
                {LAYOUT_IDS.map((id) => {
                  const Icon = LAYOUT_ICONS[id];
                  const active = id === layout;
                  const locked = Boolean(event?.lockLayout) && !active;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={cn(
                        "layout-tile",
                        active && "is-active",
                        locked && "is-locked",
                      )}
                      onClick={() => selectLayout(id)}
                      disabled={locked}
                      aria-pressed={active}
                    >
                      <span className="layout-tile__icon">
                        <Icon />
                      </span>
                      <span className="layout-tile__meta">
                        <span className="layout-tile__name">
                          {LAYOUTS[id].name}
                        </span>
                        <span className="layout-tile__hint">
                          {LAYOUTS[id].hint} · {LAYOUTS[id].shots} pose
                        </span>
                      </span>
                      {active && (
                        <span className="layout-tile__check">
                          <Check />
                        </span>
                      )}
                      {locked && (
                        <span className="layout-tile__lock">
                          <Lock />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {uploadOpen && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setUploadOpen(false)}
        >
          <div
            ref={uploadSheetRef}
            className={cn("sheet sheet--upload glass glass--deep")}
            role="dialog"
            aria-modal="true"
            aria-label={`Unggah ${shotsNeeded} foto`}
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          >
            <div className="sheet__head">
              <div>
                <h2 className="sheet__title">
                  Unggah {shotsNeeded} foto
                </h2>
                <p className="sheet__copy">
                  {shotsNeeded === 1
                    ? "Pilih satu foto. Foto akan dipotong otomatis ke frame photostrip."
                    : `Isi tiap frame dengan satu foto. Kamu bisa memilih ${shotsNeeded} foto sekaligus, atau isi satu per satu.`}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn sheet__close"
                onClick={() => setUploadOpen(false)}
                aria-label="Tutup"
              >
                <X />
              </button>
            </div>

            <div
              className={cn(
                "upload-grid",
                shotsNeeded === 1 && "upload-grid--single",
              )}
            >
              {draftShots.map((draft, index) => (
                <div
                  key={index}
                  className={cn("upload-slot", draft && "is-filled")}
                >
                  <button
                    type="button"
                    className="upload-slot__body"
                    onClick={() => pickUpload(index, "single")}
                    aria-label={
                      draft
                        ? `Ganti foto ${index + 1}`
                        : `Tambah foto ${index + 1}`
                    }
                  >
                    {draft ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={draft} alt="" />
                        <span className="upload-slot__overlay">Ganti</span>
                      </>
                    ) : (
                      <span className="upload-slot__empty">
                        <Plus />
                        <span>Tambah foto</span>
                      </span>
                    )}
                  </button>
                  <span className="upload-slot__badge">Foto {index + 1}</span>
                  {draft && (
                    <button
                      type="button"
                      className="upload-slot__remove"
                      onClick={() => removeDraft(index)}
                      aria-label={`Hapus foto ${index + 1}`}
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="upload-meta">
              <span aria-live="polite">
                {uploadFilledCount}/{shotsNeeded} foto dipilih
              </span>
              {shotsNeeded > 1 && (
                <button
                  type="button"
                  className="upload-link"
                  onClick={() => pickUpload(0, "multi")}
                  disabled={preparingUpload}
                >
                  <Upload />
                  Pilih {shotsNeeded} sekaligus
                </button>
              )}
            </div>

            {shotsNeeded > 1 &&
              draftShots[0] &&
              uploadFilledCount < shotsNeeded && (
                <button
                  type="button"
                  className="upload-link upload-link--all"
                  onClick={useFirstForAll}
                  disabled={preparingUpload}
                >
                  <Sparkles />
                  Pakai foto 1 untuk semua pose
                </button>
              )}

            <div className="upload-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setUploadOpen(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void createFromUploads()}
                disabled={uploadFilledCount < shotsNeeded || preparingUpload}
              >
                {preparingUpload ? (
                  <Loader2 className="spin" />
                ) : uploadFilledCount < shotsNeeded ? (
                  <ImagePlus />
                ) : (
                  <Check />
                )}
                {preparingUpload
                  ? "Memproses foto..."
                  : uploadFilledCount < shotsNeeded
                    ? `Isi ${shotsNeeded - uploadFilledCount} foto lagi`
                    : "Buat photostrip"}
              </button>
            </div>
          </div>
        </div>
      )}

      {zoomOpen && result && (
        <div
          ref={zoomRef}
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

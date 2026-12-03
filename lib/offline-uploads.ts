import type { LayoutId, ThemeId } from "@/lib/themes";

export const UPLOAD_FLUSHED_EVENT = "kirakii:upload-flushed";
export const UPLOAD_FAILED_EVENT = "kirakii:upload-failed";

const DB_NAME = "kirakii-offline";
const DB_VERSION = 1;
const STORE_NAME = "uploads";
const MAX_QUEUE = 12;
const MAX_BYTES = 4 * 1024 * 1024;

export type QueuedUpload = {
  id: string;
  eventSlug: string;
  theme: ThemeId;
  layout: LayoutId;
  filename: string;
  blob: Blob;
  createdAt: number;
};

export type EnqueueUploadInput = {
  eventSlug: string;
  theme: ThemeId;
  layout: LayoutId;
  filename: string;
  blob: Blob;
};

export type FlushResult = {
  uploaded: number;
  discarded: number;
  remaining: number;
};

export type UploadFlushedDetail = {
  queueId: string;
  eventSlug: string;
  photo: { id: string; url: string } | null;
};

export type UploadFailedDetail = {
  queueId: string;
  eventSlug: string;
  error: string;
};

let databasePromise: Promise<IDBDatabase> | null = null;
let flushPromise: Promise<FlushResult> | null = null;

function isSupported(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDatabase(): Promise<IDBDatabase> {
  if (!isSupported()) {
    return Promise.reject(
      new Error("Penyimpanan offline tidak didukung di browser ini."),
    );
  }
  if (!databasePromise) {
    databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const store = database.createObjectStore(STORE_NAME, {
            keyPath: "id",
          });
          store.createIndex("createdAt", "createdAt");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Gagal membuka penyimpanan offline."));
      request.onblocked = () =>
        reject(new Error("Penyimpanan offline sedang dipakai tab lain."));
    });
  }
  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Operasi penyimpanan offline gagal."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ?? new Error("Transaksi penyimpanan offline gagal."),
      );
    transaction.onabort = () =>
      reject(
        transaction.error ?? new Error("Transaksi penyimpanan offline dibatalkan."),
      );
  });
}

export async function countQueuedUploads(): Promise<number> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const done = transactionDone(transaction);
  const count = await requestResult(transaction.objectStore(STORE_NAME).count());
  await done;
  return count;
}

export async function listQueuedUploads(): Promise<QueuedUpload[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const done = transactionDone(transaction);
  const items = await requestResult(
    transaction.objectStore(STORE_NAME).getAll(),
  );
  await done;
  return (items as QueuedUpload[]).sort(
    (first, second) => first.createdAt - second.createdAt,
  );
}

export async function enqueueUpload(
  input: EnqueueUploadInput,
): Promise<QueuedUpload> {
  if (input.blob.size > MAX_BYTES) {
    throw new Error(
      "Ukuran foto melebihi 4 MB sehingga tidak bisa disimpan offline.",
    );
  }

  const queuedCount = await countQueuedUploads();
  if (queuedCount >= MAX_QUEUE) {
    throw new Error(
      "Antrean offline penuh. Sambungkan internet untuk mengunggah foto lama.",
    );
  }

  const item: QueuedUpload = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    eventSlug: input.eventSlug,
    theme: input.theme,
    layout: input.layout,
    filename: input.filename,
    blob: input.blob,
    createdAt: Date.now(),
  };

  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore(STORE_NAME).add(item);
  await done;
  return item;
}

export async function removeQueuedUpload(id: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const done = transactionDone(transaction);
  transaction.objectStore(STORE_NAME).delete(id);
  await done;
}

function dispatchFlushed(detail: UploadFlushedDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<UploadFlushedDetail>(UPLOAD_FLUSHED_EVENT, { detail }),
  );
}

function dispatchFailed(detail: UploadFailedDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<UploadFailedDetail>(UPLOAD_FAILED_EVENT, { detail }),
  );
}

function isTransientStatus(status: number): boolean {
  return status >= 500 || status === 408 || status === 429;
}

async function flushQueue(): Promise<FlushResult> {
  if (
    typeof navigator !== "undefined" &&
    !navigator.onLine
  ) {
    return {
      uploaded: 0,
      discarded: 0,
      remaining: await countQueuedUploads().catch(() => 0),
    };
  }

  const queue = await listQueuedUploads();
  if (queue.length === 0) {
    return { uploaded: 0, discarded: 0, remaining: 0 };
  }

  let uploaded = 0;
  let discarded = 0;

  for (const item of queue) {
    const formData = new FormData();
    formData.append("file", item.blob, item.filename);
    formData.append("eventSlug", item.eventSlug);
    formData.append("theme", item.theme);
    formData.append("layout", item.layout);

    try {
      const response = await fetch("/api/photos", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          photo?: { id: string; url: string };
        } | null;
        await removeQueuedUpload(item.id);
        uploaded += 1;
        dispatchFlushed({
          queueId: item.id,
          eventSlug: item.eventSlug,
          photo: payload?.photo ?? null,
        });
        continue;
      }

      if (isTransientStatus(response.status)) {
        break;
      }

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      await removeQueuedUpload(item.id);
      discarded += 1;
      dispatchFailed({
        queueId: item.id,
        eventSlug: item.eventSlug,
        error: payload.error ?? "Foto tertunda gagal diunggah.",
      });
    } catch {
      // Koneksi putus di tengah proses. Sisakan item untuk percobaan berikutnya.
      break;
    }
  }

  return {
    uploaded,
    discarded,
    remaining: await countQueuedUploads().catch(() => queue.length - uploaded),
  };
}

/**
 * Unggah semua item antrean secara berurutan. Panggilan bersamaan
 * digabung agar tidak ada upload ganda.
 */
export function flushQueuedUploads(): Promise<FlushResult> {
  if (flushPromise) return flushPromise;

  const run = flushQueue();
  flushPromise = run;
  void run.then(
    () => {
      if (flushPromise === run) flushPromise = null;
    },
    () => {
      if (flushPromise === run) flushPromise = null;
    },
  );
  return run;
}

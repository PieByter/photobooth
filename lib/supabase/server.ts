import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const PHOTO_BUCKET = "photobooth";
export const SIGNED_PHOTO_URL_TTL_SECONDS = 5 * 60;

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}

export function getServiceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!cachedClient) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export async function signedPhotoUrls(
  paths: string[],
): Promise<Map<string, string>> {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  const urls = new Map<string, string>();
  if (uniquePaths.length === 0) return urls;

  const client = getServiceClient();
  if (!client) throw new Error("Supabase service client tidak tersedia.");

  for (let offset = 0; offset < uniquePaths.length; offset += 100) {
    const batch = uniquePaths.slice(offset, offset + 100);
    const { data, error } = await client.storage
      .from(PHOTO_BUCKET)
      .createSignedUrls(batch, SIGNED_PHOTO_URL_TTL_SECONDS);

    if (error || !data) {
      console.error("create signed photo URLs", error?.message);
      throw new Error("Gagal membuat link foto sementara.");
    }

    for (const item of data) {
      if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
    }
  }

  const missingPath = uniquePaths.find((path) => !urls.has(path));
  if (missingPath) {
    console.warn("create signed photo URL missing object", missingPath);
  }

  return urls;
}

export async function signedPhotoDownloadUrl(
  path: string,
  filename: string,
): Promise<string> {
  const client = getServiceClient();
  if (!client) throw new Error("Supabase service client tidak tersedia.");

  const { data, error } = await client.storage
    .from(PHOTO_BUCKET)
    .createSignedUrl(path, SIGNED_PHOTO_URL_TTL_SECONDS, {
      download: filename,
    });
  if (error || !data?.signedUrl) {
    console.error("create signed photo download URL", error?.message);
    throw new Error("Gagal menyiapkan unduhan foto.");
  }
  return data.signedUrl;
}

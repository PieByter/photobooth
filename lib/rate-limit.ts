import { createHmac } from "node:crypto";

import { getServiceClient } from "@/lib/supabase/server";

export type RateLimitResult =
  | { ok: true; allowed: boolean; retryAfter: number }
  | { ok: false };

function clientAddress(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const address = forwardedFor?.split(",")[0]?.trim();
  return (
    address ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export function anonymousClientHash(request: Request): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Supabase service key is not configured.");
  return createHmac("sha256", secret)
    .update(clientAddress(request))
    .digest("hex");
}

export async function consumeRateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const client = getServiceClient();
  if (!client) return { ok: false };

  let identity: string;
  try {
    identity = anonymousClientHash(request);
  } catch (error) {
    console.error("hash rate limit identity", error);
    return { ok: false };
  }

  const rateKey = `${scope}:${identity}`;
  const { data, error } = await client.rpc("consume_api_rate_limit", {
    p_rate_key: rateKey,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error || typeof data !== "boolean") {
    console.error("consume rate limit", error?.message ?? "Invalid RPC response");
    return { ok: false };
  }

  return { ok: true, allowed: data, retryAfter: windowSeconds };
}

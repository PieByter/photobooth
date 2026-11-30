import { timingSafeEqual } from "node:crypto";

export function expectedHostPasscode(): string | null {
  const configured = process.env.HOST_PASSCODE;
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "kirakii";
  return null;
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function isHostRequest(request: Request): boolean {
  const expected = expectedHostPasscode();
  if (!expected) return false;
  const provided = request.headers.get("x-host-passcode");
  return Boolean(provided && safeEqual(provided, expected));
}

import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

export type StripeSignatureResult =
  | { ok: true }
  | { ok: false; reason: "missing" | "invalid" | "expired" };

function parseStripeSignatureHeader(header: string): {
  timestamp: string | null;
  signatures: string[];
} {
  const timestamp = header
    .split(",")
    .map((part) => part.trim())
    .find((part) => part.startsWith("t="))
    ?.slice(2) ?? null;
  const signatures = header
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3))
    .filter(Boolean);
  return { timestamp, signatures };
}

function safeEqualHex(left: string, right: string): boolean {
  try {
    const a = Buffer.from(left, "hex");
    const b = Buffer.from(right, "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): StripeSignatureResult {
  if (!header) return { ok: false, reason: "missing" };
  const { timestamp, signatures } = parseStripeSignatureHeader(header);
  if (!timestamp || signatures.length === 0) {
    return { ok: false, reason: "invalid" };
  }

  const issuedAt = Number(timestamp);
  if (!Number.isFinite(issuedAt)) {
    return { ok: false, reason: "invalid" };
  }
  if (Math.abs(nowSeconds - issuedAt) > TOLERANCE_SECONDS) {
    return { ok: false, reason: "expired" };
  }

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const matched = signatures.some((signature) => safeEqualHex(signature, expected));
  return matched ? { ok: true } : { ok: false, reason: "invalid" };
}

export function signStripePayload(
  rawBody: string,
  secret: string,
  timestamp = Math.floor(Date.now() / 1000),
): string {
  const v1 = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

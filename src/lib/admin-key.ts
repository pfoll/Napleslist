import { timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "nl_studio";

/** Tests may leave Studio open when ADMIN_ACCESS_KEY is unset. */
export function adminAuthFailOpenAllowed(): boolean {
  return process.env.NODE_ENV === "test";
}

export function configuredAdminAccessKey(): string | null {
  const key = process.env.ADMIN_ACCESS_KEY?.trim() ?? "";
  return key ? key : null;
}

export function adminKeyConfigured(): boolean {
  return configuredAdminAccessKey() !== null;
}

/**
 * Compare secrets with crypto.timingSafeEqual on equal-length buffers.
 * Unequal lengths return false without throwing.
 */
export function adminKeysMatch(
  provided: string | null | undefined,
  expected: string,
): boolean {
  if (provided == null) return false;
  const left = Buffer.from(provided, "utf8");
  const right = Buffer.from(expected, "utf8");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/** Parse a Cookie header into name/value pairs. Does not substring-match. */
export function parseCookieHeader(
  header: string | null | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const name = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1);
    }
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

export function cookieValueFromHeader(
  header: string | null | undefined,
  name: string,
): string | null {
  const cookies = parseCookieHeader(header);
  return Object.prototype.hasOwnProperty.call(cookies, name)
    ? cookies[name]
    : null;
}

export function adminCookieSecure(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.VERCEL_ENV === "preview"
  );
}

/**
 * True when the request may proceed without a configured key.
 * Outside NODE_ENV=test a missing key fails closed.
 */
export function missingAdminKeyAllowsAccess(): boolean {
  return !adminKeyConfigured() && adminAuthFailOpenAllowed();
}

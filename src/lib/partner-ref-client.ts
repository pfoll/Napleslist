"use client";

import {
  PARTNER_REF_COOKIE,
  PARTNER_REF_MAX_AGE_SECONDS,
  PARTNER_REF_STORAGE_KEY,
  normalizePartnerRef,
  partnerRefFromSearch,
} from "@/lib/partner-ref";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      return normalizePartnerRef(decodeURIComponent(rest.join("=") || ""));
    }
  }
  return null;
}

function writeCookie(code: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${PARTNER_REF_COOKIE}=${encodeURIComponent(code)}; Path=/; Max-Age=${PARTNER_REF_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function persistPartnerRef(code: string): void {
  const normalized = normalizePartnerRef(code);
  if (!normalized) return;
  writeCookie(normalized);
  try {
    sessionStorage.setItem(PARTNER_REF_STORAGE_KEY, normalized);
  } catch {
    // sessionStorage may be blocked; cookie is enough.
  }
}

export function readPersistedPartnerRef(): string | null {
  const fromCookie = readCookie(PARTNER_REF_COOKIE);
  if (fromCookie) return fromCookie;
  try {
    return normalizePartnerRef(sessionStorage.getItem(PARTNER_REF_STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Capture ?ref= on landing and keep first-party persistence. */
export function capturePartnerRefFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const fromQuery = partnerRefFromSearch(window.location.search);
  if (fromQuery) {
    persistPartnerRef(fromQuery);
    return fromQuery;
  }
  return readPersistedPartnerRef();
}

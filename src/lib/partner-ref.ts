export const PARTNER_REF_COOKIE = "nl_partner_ref";
export const PARTNER_REF_STORAGE_KEY = "nl_partner_ref";
export const PARTNER_REF_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const CODE_RE = /^[a-z0-9-]{1,40}$/;

export function normalizePartnerRef(value: string | null | undefined): string | null {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();
  if (!CODE_RE.test(raw)) return null;
  return raw;
}

export function partnerRefFromSearch(search: string | null | undefined): string | null {
  const params = new URLSearchParams(String(search ?? "").replace(/^\?/, ""));
  return normalizePartnerRef(params.get("ref"));
}

export function partnerRefCookieHeader(code: string): string {
  return `${PARTNER_REF_COOKIE}=${encodeURIComponent(code)}; Path=/; Max-Age=${PARTNER_REF_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function readPartnerRefFromCookieHeader(
  cookieHeader: string | null | undefined,
): string | null {
  const raw = String(cookieHeader ?? "");
  for (const part of raw.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === PARTNER_REF_COOKIE) {
      return normalizePartnerRef(decodeURIComponent(rest.join("=") || ""));
    }
  }
  return null;
}

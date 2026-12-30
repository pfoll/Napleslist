export const REFERRAL_EVENT_NAMES = [
  "profile_view",
  "call_click",
  "website_click",
  "quote_request",
  "sms_click",
  "newsletter_click",
] as const;

export type ReferralEventName = (typeof REFERRAL_EVENT_NAMES)[number];

export const INTERNAL_TRAFFIC_STORAGE_KEY = "nl_internal";
export const INTERNAL_TRAFFIC_COOKIE = "nl_internal_session";
export const ANALYTICS_OPT_OUT_KEY = "nl_analytics_opt_out";
export const ANALYTICS_OPT_OUT_COOKIE = "nl_analytics_opt_out";

export type ReferralEventProperties = {
  vendor_id: string;
  vendor_slug: string;
  category: string;
  source_page: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  referrer_domain: string;
};

const BOT_UA =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|pingdom|lighthouse|headless|headlesschrome|playwright|phantom|scrapy|python-requests|curl\/|wget|monitor|uptime/i;

export function isKnownBotUserAgent(userAgent: string | null | undefined): boolean {
  return BOT_UA.test(String(userAgent ?? ""));
}

export function isVercelPreviewHost(hostname: string | null | undefined): boolean {
  const host = String(hostname ?? "")
    .trim()
    .toLowerCase();
  if (!host) return false;
  return host.endsWith(".vercel.app");
}

export function referrerDomain(referrer: string | null | undefined): string {
  const raw = String(referrer ?? "").trim();
  if (!raw) return "";
  try {
    return new URL(raw).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function readUtmParams(search: string | null | undefined): {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
} {
  const params = new URLSearchParams(String(search ?? "").replace(/^\?/, ""));
  return {
    utm_source: params.get("utm_source")?.trim() ?? "",
    utm_medium: params.get("utm_medium")?.trim() ?? "",
    utm_campaign: params.get("utm_campaign")?.trim() ?? "",
  };
}

export function referralEventProperties(input: {
  vendorId?: string;
  vendorSlug?: string;
  category?: string;
  sourcePage?: string;
  search?: string;
  referrer?: string;
}): ReferralEventProperties {
  const utm = readUtmParams(input.search);
  return {
    vendor_id: input.vendorId?.trim() ?? "",
    vendor_slug: input.vendorSlug?.trim() ?? "",
    category: input.category?.trim() ?? "",
    source_page: input.sourcePage?.trim() ?? "",
    utm_source: utm.utm_source,
    utm_medium: utm.utm_medium,
    utm_campaign: utm.utm_campaign,
    referrer_domain: referrerDomain(input.referrer),
  };
}

export function withReferralUtm(website: string, vendorSlug: string): string {
  try {
    const url = new URL(website);
    if (!url.searchParams.has("utm_source")) {
      url.searchParams.set("utm_source", "napleslist");
    }
    if (!url.searchParams.has("utm_medium")) {
      url.searchParams.set("utm_medium", "referral");
    }
    if (!url.searchParams.has("utm_campaign")) {
      url.searchParams.set("utm_campaign", vendorSlug);
    }
    return url.toString();
  } catch {
    return website;
  }
}

export function vendorShareListingUrl(vendorSlug: string): string {
  const url = new URL(`https://napleslist.com/services/${vendorSlug}`);
  url.searchParams.set("utm_source", "napleslist");
  url.searchParams.set("utm_medium", "share");
  url.searchParams.set("utm_campaign", vendorSlug);
  return url.toString();
}

function readInternalQueryFlag(search: string | null | undefined): "1" | "0" | null {
  const params = new URLSearchParams(String(search ?? "").replace(/^\?/, ""));
  const internal = params.get("internal");
  const nlInternal = params.get("nl_internal");
  const flag = nlInternal ?? internal;
  if (flag === "1") return "1";
  if (flag === "0") return "0";
  return null;
}

export function applyInternalTrafficQuery(search: string, storage: Storage): void {
  const flag = readInternalQueryFlag(search);
  if (flag === "1") {
    storage.setItem(INTERNAL_TRAFFIC_STORAGE_KEY, "1");
    storage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
  }
  if (flag === "0") {
    storage.removeItem(INTERNAL_TRAFFIC_STORAGE_KEY);
    storage.removeItem(ANALYTICS_OPT_OUT_KEY);
  }
}

/** Persist Studio / QA opt-out in localStorage (cookie is set by the unlock API). */
export function persistInternalAnalyticsOptOut(storage: Storage): void {
  storage.setItem(INTERNAL_TRAFFIC_STORAGE_KEY, "1");
  storage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
}

export function hasAnalyticsOptOutCookie(cookie: string | null | undefined): boolean {
  return /(?:^|;\s*)nl_analytics_opt_out=1(?:;|$)/.test(String(cookie ?? ""));
}

export function hasInternalSessionCookie(cookie: string | null | undefined): boolean {
  return /(?:^|;\s*)nl_internal_session=1(?:;|$)/.test(String(cookie ?? ""));
}

export function browserInternalTraffic(input: {
  search?: string;
  userAgent?: string;
  cookie?: string;
  storageValue?: string | null;
  hostname?: string | null;
}): boolean {
  if (isKnownBotUserAgent(input.userAgent)) return true;
  if (isVercelPreviewHost(input.hostname)) return true;
  const queryFlag = readInternalQueryFlag(input.search);
  if (queryFlag === "1") return true;
  if (queryFlag === "0") return false;
  if (input.storageValue === "1") return true;
  if (hasInternalSessionCookie(input.cookie)) return true;
  if (hasAnalyticsOptOutCookie(input.cookie)) return true;
  return false;
}

export function analyticsOptedOut(input: {
  doNotTrack?: string | null;
  windowDoNotTrack?: string | null;
  msDoNotTrack?: string | null;
  storageValue?: string | null;
  cookie?: string | null;
}): boolean {
  if (input.storageValue === "1") return true;
  if (hasAnalyticsOptOutCookie(input.cookie)) return true;
  return [input.doNotTrack, input.windowDoNotTrack, input.msDoNotTrack].some(
    (value) => value === "1" || value === "yes",
  );
}

export function currentReferralContext(): {
  sourcePage: string;
  search: string;
  referrer: string;
} {
  if (typeof window === "undefined") {
    return { sourcePage: "", search: "", referrer: "" };
  }
  return {
    sourcePage: window.location.pathname,
    search: window.location.search,
    referrer: document.referrer,
  };
}

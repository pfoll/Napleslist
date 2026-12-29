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
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|pingdom|lighthouse|headless|phantom|scrapy|python-requests|curl\/|wget|monitor|uptime/i;

export function isKnownBotUserAgent(userAgent: string | null | undefined): boolean {
  return BOT_UA.test(String(userAgent ?? ""));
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

export function applyInternalTrafficQuery(search: string, storage: Storage): void {
  const params = new URLSearchParams(search.replace(/^\?/, ""));
  const flag = params.get("nl_internal");
  if (flag === "1") storage.setItem(INTERNAL_TRAFFIC_STORAGE_KEY, "1");
  if (flag === "0") storage.removeItem(INTERNAL_TRAFFIC_STORAGE_KEY);
}

export function browserInternalTraffic(input: {
  search?: string;
  userAgent?: string;
  cookie?: string;
  storageValue?: string | null;
}): boolean {
  if (isKnownBotUserAgent(input.userAgent)) return true;
  const params = new URLSearchParams(String(input.search ?? "").replace(/^\?/, ""));
  if (params.get("nl_internal") === "1") return true;
  if (params.get("nl_internal") === "0") return false;
  if (input.storageValue === "1") return true;
  return /(?:^|;\s*)nl_internal_session=1(?:;|$)/.test(String(input.cookie ?? ""));
}

export function analyticsOptedOut(input: {
  doNotTrack?: string | null;
  windowDoNotTrack?: string | null;
  msDoNotTrack?: string | null;
  storageValue?: string | null;
}): boolean {
  if (input.storageValue === "1") return true;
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

import {
  ANALYTICS_OPT_OUT_KEY,
  INTERNAL_TRAFFIC_STORAGE_KEY,
  analyticsOptedOut,
  applyInternalTrafficQuery,
  browserInternalTraffic,
  currentReferralContext,
  hasInternalSessionCookie,
  persistInternalAnalyticsOptOut,
  referralEventProperties,
  type ReferralEventProperties,
} from "@/lib/referral-tracking";

export const POSTHOG_DEFAULT_HOST = "https://us.i.posthog.com";

export const POSTHOG_CUSTOM_EVENTS = [
  "profile_view",
  "call_click",
  "website_click",
  "quote_request",
  "sms_click",
  "newsletter_click",
  "cheat_sheet_downloaded",
  "newsletter_signup",
  "for_vendors_view",
  "stripe_checkout_click",
  "realtor_concierge_view",
  "realtor_concierge_signup",
] as const;

export type PostHogCustomEvent = (typeof POSTHOG_CUSTOM_EVENTS)[number];

export type VendorAnalyticsProperties = {
  vendor_slug: string;
  category: string;
  vendor_id?: string;
};

export type NewsletterSignupProperties = {
  source: string;
  category?: string;
};

export type StripeCheckoutTier =
  | "founding"
  | "preferred"
  | "anchor_founding"
  | "anchor_standard"
  | "sponsor";

export type StripeBillingInterval = "monthly" | "annual";

export type StripeCheckoutClickProperties = {
  tier: StripeCheckoutTier;
  billing_interval: StripeBillingInterval;
};

export type RealtorConciergeProperties = {
  realtor_slug: string;
  is_demo: boolean;
};

export const STRIPE_CHECKOUT_TELEMETRY = {
  "founding-monthly": { tier: "founding", billing_interval: "monthly" },
  "founding-annual": { tier: "founding", billing_interval: "annual" },
  "preferred-monthly": { tier: "preferred", billing_interval: "monthly" },
  "anchor-monthly": { tier: "anchor_founding", billing_interval: "monthly" },
  "anchor-standard-monthly": { tier: "anchor_standard", billing_interval: "monthly" },
  "sponsor-monthly": { tier: "sponsor", billing_interval: "monthly" },
} as const satisfies Record<string, StripeCheckoutClickProperties>;

export type StripeCheckoutLinkId = keyof typeof STRIPE_CHECKOUT_TELEMETRY;

type PostHogCaptureClient = {
  capture: (event: string, properties?: Record<string, unknown>) => void;
  opt_in_capturing?: () => void;
  opt_out_capturing?: () => void;
  register?: (properties: Record<string, unknown>) => void;
};

type PostHogRuntime = {
  initialized: boolean;
  capturingEnabled: boolean;
  client: PostHogCaptureClient | null;
  lastPageviewKey: string | null;
  lastForVendorsViewKey: string | null;
};

const runtime: PostHogRuntime = {
  initialized: false,
  capturingEnabled: false,
  client: null,
  lastPageviewKey: null,
  lastForVendorsViewKey: null,
};

function trimEnv(value: string | undefined): string {
  return String(value ?? "").trim();
}

export function readPostHogKey(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  },
): string {
  return trimEnv(env.NEXT_PUBLIC_POSTHOG_KEY);
}

export function readPostHogHost(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_POSTHOG_HOST: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  },
): string {
  return trimEnv(env.NEXT_PUBLIC_POSTHOG_HOST) || POSTHOG_DEFAULT_HOST;
}

export function normalizePathname(pathname: string | null | undefined): string {
  const raw = String(pathname ?? "").trim();
  if (!raw) return "";
  const withoutQuery = raw.split("?")[0] ?? "";
  const withoutHash = withoutQuery.split("#")[0] ?? "";
  if (!withoutHash) return "";
  return withoutHash.startsWith("/") ? withoutHash : `/${withoutHash}`;
}

export function isPostHogAllowedPath(pathname: string | null | undefined): boolean {
  const path = normalizePathname(pathname);
  if (!path) return false;
  if (path === "/admin" || path.startsWith("/admin/")) return false;
  if (path === "/api" || path.startsWith("/api/")) return false;
  return true;
}

export function shouldInitializePostHog(input: {
  pathname: string | null | undefined;
  key?: string | null;
}): boolean {
  const key = trimEnv(input.key ?? readPostHogKey());
  return Boolean(key) && isPostHogAllowedPath(input.pathname);
}

function vendorReferralProperties(
  input: VendorAnalyticsProperties,
): ReferralEventProperties {
  const context = currentReferralContext();
  return referralEventProperties({
    vendorId: input.vendor_id,
    vendorSlug: input.vendor_slug,
    category: input.category,
    sourcePage: context.sourcePage,
    search: context.search,
    referrer: context.referrer,
  });
}

export function vendorCallClickProperties(
  input: VendorAnalyticsProperties,
): ReferralEventProperties {
  return vendorReferralProperties(input);
}

export function vendorWebsiteClickProperties(
  input: VendorAnalyticsProperties,
): ReferralEventProperties {
  return vendorReferralProperties(input);
}

export function vendorQuoteSubmitProperties(
  input: VendorAnalyticsProperties,
): ReferralEventProperties {
  return vendorReferralProperties(input);
}

export function newsletterSignupProperties(
  input: NewsletterSignupProperties,
): NewsletterSignupProperties {
  const properties: NewsletterSignupProperties = { source: input.source };
  if (input.category) properties.category = input.category;
  return properties;
}

export function stripeCheckoutClickProperties(
  linkId: string,
): StripeCheckoutClickProperties | null {
  if (!(linkId in STRIPE_CHECKOUT_TELEMETRY)) return null;
  return STRIPE_CHECKOUT_TELEMETRY[linkId as StripeCheckoutLinkId];
}

export function realtorConciergeProperties(
  input: RealtorConciergeProperties,
): RealtorConciergeProperties {
  return {
    realtor_slug: input.realtor_slug,
    is_demo: Boolean(input.is_demo),
  };
}

function currentPathname(pathname?: string | null): string {
  if (pathname) return normalizePathname(pathname);
  if (typeof window === "undefined") return "";
  return normalizePathname(window.location.pathname);
}

function canCapture(pathname?: string | null): boolean {
  if (!readPostHogKey()) return false;
  if (!isPostHogAllowedPath(currentPathname(pathname))) return false;
  if (!runtime.initialized || !runtime.capturingEnabled || !runtime.client) return false;
  if (typeof window !== "undefined") {
    const internal = browserInternalTraffic({
      search: window.location.search,
      userAgent: navigator.userAgent,
      cookie: document.cookie,
      storageValue: window.localStorage.getItem(INTERNAL_TRAFFIC_STORAGE_KEY),
      hostname: window.location.hostname,
    });
    if (internal) return false;
  }
  return true;
}

function markInternalPerson(client: PostHogCaptureClient | null): void {
  client?.register?.({
    internal: true,
    is_internal: true,
  });
}

function disableCapturing(client: PostHogCaptureClient | null): void {
  runtime.capturingEnabled = false;
  runtime.lastPageviewKey = null;
  runtime.lastForVendorsViewKey = null;
  client?.opt_out_capturing?.();
}

function partnerRefProperty(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const match = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("nl_partner_ref="));
    if (match) {
      const value = decodeURIComponent(match.slice("nl_partner_ref=".length));
      if (value) return { partnerRef: value };
    }
    const stored = sessionStorage.getItem("nl_partner_ref");
    if (stored) return { partnerRef: stored };
  } catch {
    return {};
  }
  return {};
}

export function capturePostHogEvent(
  event: string,
  properties?: Record<string, unknown>,
  pathname?: string | null,
): boolean {
  if (!canCapture(pathname)) return false;
  runtime.client?.capture(event, { ...partnerRefProperty(), ...properties });
  return true;
}

export function captureVendorCallClick(
  input: VendorAnalyticsProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent(
    "call_click",
    vendorCallClickProperties(input),
    pathname,
  );
}

export function captureVendorWebsiteClick(
  input: VendorAnalyticsProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent(
    "website_click",
    vendorWebsiteClickProperties(input),
    pathname,
  );
}

export function captureVendorQuoteSubmit(
  input: VendorAnalyticsProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent(
    "quote_request",
    vendorQuoteSubmitProperties(input),
    pathname,
  );
}

export function captureNewsletterSignup(
  input: NewsletterSignupProperties,
  pathname?: string | null,
): boolean {
  const context = currentReferralContext();
  return capturePostHogEvent(
    "newsletter_click",
    {
      ...newsletterSignupProperties(input),
      ...referralEventProperties({
        sourcePage: context.sourcePage || pathname || "",
        search: context.search,
        referrer: context.referrer,
      }),
    },
    pathname,
  );
}

export function captureForVendorsView(
  pageviewKey = "/for-vendors",
  pathname?: string | null,
): boolean {
  const path = currentPathname(pathname ?? "/for-vendors");
  if (path !== "/for-vendors") return false;
  if (!canCapture(path)) return false;
  if (runtime.lastForVendorsViewKey === pageviewKey) return false;
  runtime.client?.capture("for_vendors_view", { path: "/for-vendors" });
  runtime.lastForVendorsViewKey = pageviewKey;
  return true;
}

export function captureStripeCheckoutClick(
  linkId: string,
  pathname?: string | null,
): boolean {
  const properties = stripeCheckoutClickProperties(linkId);
  if (!properties) return false;
  return capturePostHogEvent("stripe_checkout_click", properties, pathname);
}

export function captureRealtorConciergeView(
  input: RealtorConciergeProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent(
    "realtor_concierge_view",
    realtorConciergeProperties(input),
    pathname,
  );
}

export function captureRealtorConciergeSignup(
  input: RealtorConciergeProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent(
    "realtor_concierge_signup",
    realtorConciergeProperties(input),
    pathname,
  );
}

export function capturePostHogPageview(
  pageviewKey: string,
  pathname?: string | null,
): boolean {
  if (!canCapture(pathname)) return false;
  if (runtime.lastPageviewKey === pageviewKey) return false;
  const currentUrl =
    typeof window === "undefined" ? pageviewKey : window.location.href;
  runtime.client?.capture("$pageview", { $current_url: currentUrl });
  runtime.lastPageviewKey = pageviewKey;
  return true;
}

export function syncPostHogPath(pathname: string | null | undefined): void {
  if (typeof window !== "undefined") {
    const internal = browserInternalTraffic({
      search: window.location.search,
      userAgent: navigator.userAgent,
      cookie: document.cookie,
      storageValue: window.localStorage.getItem(INTERNAL_TRAFFIC_STORAGE_KEY),
      hostname: window.location.hostname,
    });
    if (internal) {
      markInternalPerson(runtime.client);
      disableCapturing(runtime.client);
      return;
    }
  }
  if (isPostHogAllowedPath(pathname) && readPostHogKey()) {
    if (runtime.initialized) {
      runtime.client?.opt_in_capturing?.();
      runtime.capturingEnabled = true;
    }
    return;
  }
  disableCapturing(runtime.client);
}

export async function initPostHogIfAllowed(
  pathname: string | null | undefined,
): Promise<boolean> {
  if (!shouldInitializePostHog({ pathname })) {
    syncPostHogPath(pathname);
    return false;
  }
  if (typeof window === "undefined") return false;

  applyInternalTrafficQuery(window.location.search, window.localStorage);
  if (hasInternalSessionCookie(document.cookie)) {
    persistInternalAnalyticsOptOut(window.localStorage);
  }

  const optedOut = analyticsOptedOut({
    doNotTrack: navigator.doNotTrack,
    windowDoNotTrack: (window as Window & { doNotTrack?: string }).doNotTrack,
    msDoNotTrack: (navigator as Navigator & { msDoNotTrack?: string }).msDoNotTrack,
    storageValue: window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY),
    cookie: document.cookie,
  });
  const internal = browserInternalTraffic({
    search: window.location.search,
    userAgent: navigator.userAgent,
    cookie: document.cookie,
    storageValue: window.localStorage.getItem(INTERNAL_TRAFFIC_STORAGE_KEY),
    hostname: window.location.hostname,
  });

  if (optedOut || internal) {
    if (!runtime.initialized) {
      const posthog = (await import("posthog-js")).default;
      posthog.init(readPostHogKey(), {
        api_host: readPostHogHost(),
        defaults: "2026-08-30",
        capture_pageview: false,
        capture_pageleave: false,
        person_profiles: "identified_only",
        persistence: "memory",
        disable_session_recording: true,
        autocapture: false,
        opt_out_capturing_by_default: true,
      });
      runtime.client = posthog;
      runtime.initialized = true;
    }
    markInternalPerson(runtime.client);
    disableCapturing(runtime.client);
    return false;
  }

  if (!runtime.initialized) {
    const posthog = (await import("posthog-js")).default;
    posthog.init(readPostHogKey(), {
      api_host: readPostHogHost(),
      defaults: "2026-08-30",
      capture_pageview: false,
      capture_pageleave: false,
      person_profiles: "never",
      persistence: "memory",
      disable_session_recording: true,
      autocapture: false,
    });
    runtime.client = posthog;
    runtime.initialized = true;
  }

  runtime.client?.register?.({
    internal: false,
    is_internal: false,
  });
  runtime.client?.opt_in_capturing?.();
  runtime.capturingEnabled = true;
  return true;
}

export function setAnalyticsOptOut(optOut: boolean): void {
  if (typeof window === "undefined") return;
  if (optOut) window.localStorage.setItem(ANALYTICS_OPT_OUT_KEY, "1");
  else window.localStorage.removeItem(ANALYTICS_OPT_OUT_KEY);
  if (optOut) {
    runtime.capturingEnabled = false;
    runtime.client?.opt_out_capturing?.();
    return;
  }
  if (
    analyticsOptedOut({
      doNotTrack: typeof navigator === "undefined" ? null : navigator.doNotTrack,
      storageValue: null,
    })
  ) {
    return;
  }
  runtime.client?.opt_in_capturing?.();
  runtime.capturingEnabled = Boolean(runtime.client);
}

export function captureProfileView(
  input: VendorAnalyticsProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent("profile_view", vendorReferralProperties(input), pathname);
}

export function captureSmsClick(
  input: VendorAnalyticsProperties,
  pathname?: string | null,
): boolean {
  return capturePostHogEvent("sms_click", vendorReferralProperties(input), pathname);
}

export function captureCheatSheetDownloaded(
  source: "cheat-sheet-page" | "guides" | "homepage",
  pathname?: string | null,
): boolean {
  return capturePostHogEvent("cheat_sheet_downloaded", { source }, pathname);
}

export function isPostHogInitialized(): boolean {
  return runtime.initialized;
}

export function bindPostHogClientForTests(client: PostHogCaptureClient | null): void {
  runtime.client = client;
  runtime.initialized = Boolean(client);
  runtime.capturingEnabled = Boolean(client);
  runtime.lastPageviewKey = null;
  runtime.lastForVendorsViewKey = null;
}

export function resetPostHogClientForTests(): void {
  runtime.client = null;
  runtime.initialized = false;
  runtime.capturingEnabled = false;
  runtime.lastPageviewKey = null;
  runtime.lastForVendorsViewKey = null;
}

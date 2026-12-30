import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  STRIPE_CHECKOUT_TELEMETRY,
  bindPostHogClientForTests,
  captureForVendorsView,
  captureNewsletterSignup,
  capturePostHogEvent,
  captureRealtorConciergeSignup,
  captureRealtorConciergeView,
  captureStripeCheckoutClick,
  captureVendorCallClick,
  captureVendorQuoteSubmit,
  captureVendorWebsiteClick,
  initPostHogIfAllowed,
  isPostHogAllowedPath,
  newsletterSignupProperties,
  readPostHogHost,
  readPostHogKey,
  realtorConciergeProperties,
  resetPostHogClientForTests,
  shouldInitializePostHog,
  stripeCheckoutClickProperties,
  vendorCallClickProperties,
  vendorQuoteSubmitProperties,
  vendorWebsiteClickProperties,
} from "./posthog-client";
import {
  buildLaunchReadinessSnapshot,
  detectLaunchReadinessToolEnv,
} from "./launch-readiness";
import type { Vendor } from "./types";

const ORIGINAL_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const ORIGINAL_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST;

afterEach(() => {
  resetPostHogClientForTests();
  if (ORIGINAL_KEY === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
  else process.env.NEXT_PUBLIC_POSTHOG_KEY = ORIGINAL_KEY;
  if (ORIGINAL_HOST === undefined) delete process.env.NEXT_PUBLIC_POSTHOG_HOST;
  else process.env.NEXT_PUBLIC_POSTHOG_HOST = ORIGINAL_HOST;
});

function sampleVendor(): Vendor {
  return {
    id: "v-ph",
    slug: "catalyst-air-conditioning",
    name: "Catalyst Air Conditioning",
    displayName: "Catalyst Air Conditioning",
    category: "HVAC",
    services: ["Air Conditioning"],
    website: "https://example.com",
    phone: "239-262-4512",
    phoneHref: "tel:+12392624512",
    email: null,
    address: null,
    serviceArea: "Naples, FL",
    hours: null,
    founded: null,
    license: null,
    blurb:
      "Catalyst Air Conditioning keeps a full editorial note with service area, crew notes, licensing reminders, and homeowner hiring checks written for Naples residents.",
    listingTier: "preferred",
    preferred: true,
    claimed: true,
    pipelineStage: "active-preferred",
    mrr: 0,
    verifiedLicense: true,
  };
}

describe("PostHog public path allowlist", () => {
  it("allows public homeowner routes and excludes Studio and API paths", () => {
    for (const path of [
      "/",
      "/services",
      "/services/catalyst-air-conditioning",
      "/for-vendors",
      "/newsletter",
      "/guides",
      "/with/demo",
    ]) {
      assert.equal(isPostHogAllowedPath(path), true, path);
    }

    for (const path of [
      "/admin",
      "/admin/",
      "/admin/vendors",
      "/admin/demand-radar",
      "/admin/relationships",
      "/api",
      "/api/vendor-events",
      "/api/newsletter",
    ]) {
      assert.equal(isPostHogAllowedPath(path), false, path);
    }
  });
});

describe("PostHog no-op without a project key", () => {
  it("does not initialize or capture when NEXT_PUBLIC_POSTHOG_KEY is missing", async () => {
    delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
    const captured: Array<{ event: string; properties?: Record<string, unknown> }> = [];
    bindPostHogClientForTests({
      capture(event, properties) {
        captured.push({ event, properties });
      },
    });

    assert.equal(readPostHogKey(), "");
    assert.equal(shouldInitializePostHog({ pathname: "/", key: "" }), false);
    assert.equal(await initPostHogIfAllowed("/"), false);
    assert.equal(
      captureVendorCallClick(
        { vendor_slug: "catalyst-air-conditioning", category: "HVAC" },
        "/",
      ),
      false,
    );
    assert.equal(captured.length, 0);
  });

  it("reads the host from env and falls back only when the host is unset", () => {
    assert.equal(
      readPostHogHost({ NEXT_PUBLIC_POSTHOG_HOST: "https://us.i.posthog.com" }),
      "https://us.i.posthog.com",
    );
    assert.equal(readPostHogHost({}), "https://us.i.posthog.com");
  });
});

describe("PostHog custom event payloads", () => {
  it("builds vendor and newsletter payloads with vendor_slug and category", () => {
    assert.equal(
      vendorCallClickProperties({
        vendor_slug: "catalyst-air-conditioning",
        category: "HVAC",
      }).vendor_slug,
      "catalyst-air-conditioning",
    );
    assert.equal(
      vendorWebsiteClickProperties({
        vendor_slug: "catalyst-air-conditioning",
        category: "HVAC",
      }).category,
      "HVAC",
    );
    assert.equal(
      vendorQuoteSubmitProperties({
        vendor_slug: "catalyst-air-conditioning",
        category: "HVAC",
      }).vendor_slug,
      "catalyst-air-conditioning",
    );
    assert.deepEqual(newsletterSignupProperties({ source: "homepage" }), {
      source: "homepage",
    });
    assert.deepEqual(
      newsletterSignupProperties({ source: "category-guide", category: "HVAC" }),
      { source: "category-guide", category: "HVAC" },
    );
  });

  it("captures structured events on public routes and no-ops on /admin", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_public";
    const captured: Array<{ event: string; properties?: Record<string, unknown> }> = [];
    bindPostHogClientForTests({
      capture(event, properties) {
        captured.push({ event, properties });
      },
    });

    assert.equal(
      captureVendorCallClick(
        { vendor_slug: "catalyst-air-conditioning", category: "HVAC" },
        "/services/catalyst-air-conditioning",
      ),
      true,
    );
    assert.equal(
      captureVendorWebsiteClick(
        { vendor_slug: "catalyst-air-conditioning", category: "HVAC" },
        "/services",
      ),
      true,
    );
    assert.equal(
      captureVendorQuoteSubmit(
        { vendor_slug: "catalyst-air-conditioning", category: "HVAC" },
        "/services/catalyst-air-conditioning",
      ),
      true,
    );
    assert.equal(captureNewsletterSignup({ source: "homepage" }, "/"), true);
    assert.equal(
      captureVendorCallClick(
        { vendor_slug: "catalyst-air-conditioning", category: "HVAC" },
        "/admin/vendors",
      ),
      false,
    );
    assert.equal(capturePostHogEvent("call_click", {}, "/admin"), false);

    assert.deepEqual(
      captured.map((item) => item.event),
      [
        "call_click",
        "website_click",
        "quote_request",
        "newsletter_click",
      ],
    );
    assert.equal(captured[0]?.properties?.vendor_slug, "catalyst-air-conditioning");
    assert.equal(captured[0]?.properties?.category, "HVAC");
    assert.equal(captured[3]?.properties?.source, "homepage");
  });

  it("captures for_vendors_view once and all 6 stripe_checkout_click payloads", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_public";
    const captured: Array<{ event: string; properties?: Record<string, unknown> }> = [];
    bindPostHogClientForTests({
      capture(event, properties) {
        captured.push({ event, properties });
      },
    });

    assert.equal(captureForVendorsView("/for-vendors", "/for-vendors"), true);
    assert.equal(captureForVendorsView("/for-vendors", "/for-vendors"), false);
    assert.equal(captureForVendorsView("/for-vendors", "/admin"), false);

    const expected = [
      ["founding-monthly", { tier: "founding", billing_interval: "monthly" }],
      ["founding-annual", { tier: "founding", billing_interval: "annual" }],
      ["preferred-monthly", { tier: "preferred", billing_interval: "monthly" }],
      ["anchor-monthly", { tier: "anchor_founding", billing_interval: "monthly" }],
      ["anchor-standard-monthly", { tier: "anchor_standard", billing_interval: "monthly" }],
      ["sponsor-monthly", { tier: "sponsor", billing_interval: "monthly" }],
    ] as const;

    assert.equal(Object.keys(STRIPE_CHECKOUT_TELEMETRY).length, 6);
    for (const [linkId, properties] of expected) {
      assert.deepEqual(stripeCheckoutClickProperties(linkId), properties);
      assert.equal(captureStripeCheckoutClick(linkId, "/for-vendors"), true);
      assert.equal(captureStripeCheckoutClick(linkId, "/admin/vendors"), false);
    }

    assert.equal(captured[0]?.event, "for_vendors_view");
    assert.deepEqual(
      captured.filter((item) => item.event === "stripe_checkout_click").map((item) => item.properties),
      expected.map(([, properties]) => properties),
    );
  });

  it("captures realtor_concierge_view and realtor_concierge_signup on public routes only", () => {
    process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_test_public";
    const captured: Array<{ event: string; properties?: Record<string, unknown> }> = [];
    bindPostHogClientForTests({
      capture(event, properties) {
        captured.push({ event, properties });
      },
    });

    const props = realtorConciergeProperties({
      realtor_slug: "demo",
      is_demo: true,
    });
    assert.deepEqual(props, { realtor_slug: "demo", is_demo: true });

    assert.equal(
      captureRealtorConciergeView(
        { realtor_slug: "demo", is_demo: true },
        "/with/demo",
      ),
      true,
    );
    assert.equal(
      captureRealtorConciergeSignup(
        { realtor_slug: "demo", is_demo: true },
        "/with/demo",
      ),
      true,
    );
    assert.equal(
      captureRealtorConciergeView(
        { realtor_slug: "demo", is_demo: true },
        "/admin",
      ),
      false,
    );

    assert.deepEqual(
      captured.map((item) => item.event),
      ["realtor_concierge_view", "realtor_concierge_signup"],
    );
    assert.deepEqual(captured[0]?.properties, {
      realtor_slug: "demo",
      is_demo: true,
    });
  });
});

describe("PostHog internal traffic exclusion", () => {
  it("treats admin unlock, internal flags, bots, and preview hosts as excluded", async () => {
    const {
      browserInternalTraffic,
      isKnownBotUserAgent,
      isVercelPreviewHost,
      analyticsOptedOut,
      applyInternalTrafficQuery,
      persistInternalAnalyticsOptOut,
      ANALYTICS_OPT_OUT_KEY,
      INTERNAL_TRAFFIC_STORAGE_KEY,
    } = await import("./referral-tracking");

    assert.equal(isKnownBotUserAgent("HeadlessChrome/120"), true);
    assert.equal(isKnownBotUserAgent("Mozilla/5.0 Playwright"), true);
    assert.equal(isVercelPreviewHost("project-git-branch-team.vercel.app"), true);
    assert.equal(isVercelPreviewHost("napleslist.com"), false);

    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    } as Storage;

    applyInternalTrafficQuery("?internal=1", storage);
    assert.equal(store.get(INTERNAL_TRAFFIC_STORAGE_KEY), "1");
    assert.equal(store.get(ANALYTICS_OPT_OUT_KEY), "1");

    persistInternalAnalyticsOptOut(storage);
    assert.equal(analyticsOptedOut({ storageValue: store.get(ANALYTICS_OPT_OUT_KEY) }), true);
    assert.equal(
      browserInternalTraffic({
        cookie: "nl_internal_session=1; nl_analytics_opt_out=1",
        userAgent: "Mozilla/5.0",
      }),
      true,
    );
  });
});

describe("Launch Readiness PostHog auto-detection", () => {
  it("marks PostHog connected when NEXT_PUBLIC_POSTHOG_KEY or POSTHOG_API_KEY is set", () => {
    assert.equal(
      detectLaunchReadinessToolEnv("posthog", {
        NEXT_PUBLIC_POSTHOG_KEY: "phc_test_public",
      }),
      true,
    );
    assert.equal(
      detectLaunchReadinessToolEnv("posthog", { POSTHOG_API_KEY: "phx_test" }),
      true,
    );
    assert.equal(detectLaunchReadinessToolEnv("posthog", {}), false);

    const snapshot = buildLaunchReadinessSnapshot({
      vendors: [sampleVendor()],
      env: { NEXT_PUBLIC_POSTHOG_KEY: "phc_test_public" },
      today: "2026-12-28",
    });
    const tools = snapshot.items.find((item) => item.id === "connect-tools");
    const posthog = tools?.tools?.find((tool) => tool.id === "posthog");
    assert.equal(posthog?.envDetected, true);
    assert.equal(posthog?.connected, true);
    assert.equal(tools?.countLabel, "5 / 5 tools connected");
  });
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderLegalMarkdown } from "./legal-markdown";
import { electricalListings } from "../data/electrical-listings";
import { pestControlListings } from "../data/pest-control-listings";
import { seedVendors } from "../data/vendors";
import {
  publicPlacementLabel,
  showsFoundingPartnerSeal,
} from "./vendor-placement";
import { getOpsStore } from "./ops-backend";
import { mergeOpsValue } from "./ops-sync";
import {
  readLatestReferralSnapshot,
  saveReferralSnapshot,
} from "./referral-store";
import { validateReferralSnapshot } from "./referral-snapshot";
import { sanitizePublicVendor } from "./vendor-sanitize";
import { resolveExceptionEntityLabel } from "./store";
import { etDateString, etYesterdayString, usageDayKeys } from "./ops-usage";
import {
  etDateFromAsOf,
  referralSnapshotKey,
} from "./referral-snapshot";
import {
  analyticsOptedOut,
  browserInternalTraffic,
  vendorShareListingUrl,
} from "./referral-tracking";
import { buildSitemapEntries } from "./seo";

const fixture = {
  schemaVersion: 1,
  asOf: "2026-12-30T12:00:00-05:00",
  window: { start: "2026-12-01", end: "2026-12-30", timezone: "America/New_York" },
  sources: { posthogProject: "852218", gscProperty: "sc-domain:napleslist.com" },
  site: {
    pageviews: 4,
    visitors: 3,
    funnel: [
      { step: "site_visit", count: 3 },
      { step: "profile_view", count: 2 },
      { step: "contact_click", count: 1 },
      { step: "quote_request", count: 0 },
    ],
    topPages: [{ path: "/services/pest-control-of-naples", views: 2 }],
    topSources: [{ source: "google", medium: "organic", visits: 2 }],
  },
  vendors: [
    {
      vendorId: "v-202612300001",
      slug: "pest-control-of-naples",
      category: "pest-control",
      counts: {
        profile_view: 2,
        call_click: 1,
        website_click: 0,
        quote_request: 0,
        sms_click: 0,
        newsletter_click: 0,
      },
      daily: [
        {
          date: "2026-12-30",
          profile_view: 2,
          call_click: 1,
          website_click: 0,
          quote_request: 0,
          sms_click: 0,
          newsletter_click: 0,
        },
      ],
    },
  ],
  categories: [
    {
      category: "pest-control",
      counts: {
        profile_view: 2,
        call_click: 1,
        website_click: 0,
        quote_request: 0,
        sms_click: 0,
        newsletter_click: 0,
      },
    },
  ],
  gsc: {
    clicks: 1,
    impressions: 10,
    ctr: 0.1,
    position: 4,
    indexedPages: 2,
    daily: [{ date: "2026-12-30", clicks: 1, impressions: 10 }],
    topQueries: [{ query: "naples pest control", clicks: 1, impressions: 4 }],
    topPages: [{ path: "/services/category/pest-control", clicks: 1, impressions: 4 }],
  },
};

describe("release 1 referral, pest, seal, and merge", () => {
  it("validates a fixture snapshot and stores it in memory", async () => {
    const validated = validateReferralSnapshot(fixture, new Set(["v-202612300001"]));
    assert.equal(validated.ok, true, validated.errors.join("; "));
    assert.equal(validated.etDate, "2026-12-30");
    const stored = await saveReferralSnapshot(validated.etDate!, validated.snapshot!);
    assert.equal(stored, "referrals:v1:2026-12-30");
    const latest = await readLatestReferralSnapshot();
    assert.equal(latest?.snapshot.vendors[0]?.slug, "pest-control-of-naples");
  });

  it("rejects personal data and query strings", () => {
    const bad = structuredClone(fixture);
    bad.site.topPages[0]!.path = "/services?email=a@example.com";
    const validated = validateReferralSnapshot(bad);
    assert.equal(validated.ok, false);
  });

  it("publishes four free pest listings without seals, emails, or review counts", () => {
    assert.equal(pestControlListings.length, 4);
    for (const vendor of pestControlListings) {
      const publicVendor = sanitizePublicVendor(
        seedVendors.find((item) => item.slug === vendor.slug)!,
      );
      assert.equal(publicVendor.category, "Pest Control");
      assert.equal(publicVendor.sealIssued, false);
      assert.equal(showsFoundingPartnerSeal(publicVendor), false);
      assert.equal(publicVendor.email, null);
      assert.equal(publicVendor.reviewCount, null);
      assert.match(publicVendor.license ?? "", /^JB\d+$/);
      assert.equal(JSON.stringify(publicVendor).includes("@"), false);
    }
    const antim = seedVendors.find((vendor) => vendor.slug === "antimidators");
    assert.match(antim?.blurb ?? "", /not termites/);
    const expiry = Object.fromEntries(
      pestControlListings.map((vendor) => [vendor.slug, vendor.licenseExpiresAt]),
    );
    assert.equal(expiry["infinite-pest-solutions"], "2027-01-31");
    assert.equal(expiry["native-sun-pest-control"], "2027-01-31");
    assert.equal(expiry["pest-control-of-naples"], "2027-02-28");
    assert.equal(
      seedVendors.some((vendor) => vendor.slug === "pest-solutions-plus"),
      false,
    );
  });

  it("publishes Southern Electric as a free Electrical listing with ER license", () => {
    assert.equal(electricalListings.length, 1);
    const seeded = seedVendors.find((item) => item.slug === "southern-electric-llc");
    assert.ok(seeded);
    const publicVendor = sanitizePublicVendor(seeded!);
    assert.equal(publicVendor.category, "Electrical");
    assert.equal(publicVendor.listingTier, "basic");
    assert.equal(publicVendor.preferred, false);
    assert.equal(publicVendor.claimed, false);
    assert.equal(publicVendor.sealIssued, false);
    assert.equal(showsFoundingPartnerSeal(publicVendor), false);
    assert.equal(publicVendor.email, null);
    assert.equal(publicVendor.reviewCount, null);
    assert.equal(publicVendor.license, "ER13016525");
    assert.equal(publicVendor.licenseVerifiedAt, "2026-12-29");
    assert.equal(seeded!.licenseExpiresAt, "2028-08-31");
    assert.equal(publicVendor.verifiedLicense, true);
    assert.equal(publicPlacementLabel(publicVendor), "Licensed and Listed");
    assert.equal(JSON.stringify(publicVendor).includes("@"), false);
    assert.equal(JSON.stringify(publicVendor).includes("—"), false);
    assert.equal(JSON.stringify(publicVendor).includes("–"), false);
  });

  it("appends prospect vendors and decision makers without dropping existing rows", async () => {
    const store = getOpsStore();
    await store.put(
      "ops/napleslist-state.json",
      JSON.stringify({
        vendors: [{ id: "v1", slug: "vicky-cleaning" }],
        decisions: [],
        exceptions: [],
      }),
    );
    await store.put(
      "ops/vendor-decision-makers.json",
      JSON.stringify({
        records: [{ companyName: "Existing Co", vendorSlug: "existing-co" }],
        updatedAt: null,
      }),
    );
    const mergedState = (await mergeOpsValue("napleslist-state", {
      vendors: [
        { id: "v1", slug: "changed" },
        { id: "v-new", slug: "new-prospect" },
      ],
      decisions: [],
      exceptions: [],
    })) as { vendors: Array<{ id: string; slug: string }> };
    assert.deepEqual(
      mergedState.vendors.map((vendor) => vendor.id),
      ["v1", "v-new"],
    );
    assert.equal(mergedState.vendors[0]?.slug, "vicky-cleaning");

    const mergedPeople = (await mergeOpsValue("vendor-decision-makers", {
      records: [
        { companyName: "Existing Co", vendorSlug: "existing-co", contactName: "Changed" },
        { companyName: "New Co", vendorSlug: "new-co" },
      ],
    })) as { records: Array<{ vendorSlug?: string; contactName?: string }> };
    assert.equal(mergedPeople.records.length, 2);
    assert.equal(mergedPeople.records[0]?.contactName, undefined);
  });

  it("keeps the cheat sheet ungated and the PDF path public", () => {
    const page = readFileSync(new URL("../app/cheat-sheet/page.tsx", import.meta.url), "utf8");
    const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    const guides = readFileSync(new URL("../app/guides/page.tsx", import.meta.url), "utf8");
    const download = readFileSync(new URL("../components/site/CheatSheetDownload.tsx", import.meta.url), "utf8");
    assert.equal(download.includes("/downloads/naples-homeowner-cheat-sheet.pdf"), true);
    assert.equal(page.includes("CheatSheetDownload"), true);
    assert.equal(page.includes("email"), true);
    assert.equal(home.includes("/cheat-sheet"), true);
    assert.equal(guides.includes("source=\"guides\""), true);
    assert.equal(page.includes("—"), false);
  });

  it("labels non-vendor exceptions without falling back to Unknown", () => {
    assert.equal(
      resolveExceptionEntityLabel({
        entityId: "receipts-month",
        entityLabel: "Unknown",
        title: "Monthly ROI receipts are ready to preview",
        type: "renewal",
      }),
      "ROI receipts (this month)",
    );
    assert.equal(
      resolveExceptionEntityLabel({
        entityId: "issue-next",
        entityLabel: "Unknown",
        title: "Wednesday issue draft and spotlight slot need sign-off",
        type: "editorial",
      }),
      "Newsletter: next issue",
    );
    assert.equal(
      resolveExceptionEntityLabel({
        entityId: "other-task",
        entityLabel: "Unknown",
        title: "Call the vendor back",
        type: "editorial",
      }),
      "Call the vendor back",
    );
  });

  it("buckets usage days and referral keys on the America/New_York calendar across UTC midnight", () => {
    // 2026-12-30 02:30 UTC is still 2026-12-29 in America/New_York.
    const afterUtcMidnight = new Date("2026-12-30T02:30:00.000Z");
    assert.equal(afterUtcMidnight.toISOString().slice(0, 10), "2026-12-30");
    assert.equal(etDateString(afterUtcMidnight), "2026-12-29");
    assert.equal(etYesterdayString(afterUtcMidnight), "2026-12-28");
    const keys = usageDayKeys(afterUtcMidnight);
    assert.equal(keys.todayKey, "ops:v1:usage:2026-12-29");
    assert.equal(keys.yesterdayKey, "ops:v1:usage:2026-12-28");

    // Midday UTC on Dec 29 is still Dec 29 ET. The old 36-hour subtraction
    // landed on Dec 27 and labeled that day as yesterday.
    const midday = new Date("2026-12-29T16:00:00.000Z");
    assert.equal(etYesterdayString(midday), "2026-12-28");
    assert.equal(usageDayKeys(midday).yesterdayKey, "ops:v1:usage:2026-12-28");

    assert.equal(etDateFromAsOf("2026-12-30T02:30:00.000Z"), "2026-12-29");
    assert.equal(
      referralSnapshotKey(etDateFromAsOf("2026-12-30T02:30:00.000Z")!),
      "referrals:v1:2026-12-29",
    );
  });

  it("marks internal traffic and respects analytics opt-out signals", () => {
    assert.equal(
      browserInternalTraffic({ search: "?nl_internal=1", userAgent: "Mozilla/5.0" }),
      true,
    );
    assert.equal(
      browserInternalTraffic({ search: "?internal=1", userAgent: "Mozilla/5.0" }),
      true,
    );
    assert.equal(
      browserInternalTraffic({ storageValue: "1", userAgent: "Mozilla/5.0" }),
      true,
    );
    assert.equal(
      browserInternalTraffic({ cookie: "nl_internal_session=1", userAgent: "Mozilla/5.0" }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        cookie: "nl_analytics_opt_out=1",
        userAgent: "Mozilla/5.0",
      }),
      true,
    );
    assert.equal(
      browserInternalTraffic({ userAgent: "Googlebot/2.1" }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0.0.0 Safari/537.36",
      }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        userAgent: "Mozilla/5.0 (compatible; Lighthouse)",
      }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        userAgent: "Mozilla/5.0 Playwright",
      }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        hostname: "napleslist-git-preview.vercel.app",
        userAgent: "Mozilla/5.0",
      }),
      true,
    );
    assert.equal(
      browserInternalTraffic({
        search: "?nl_internal=0",
        storageValue: "1",
        userAgent: "Mozilla/5.0",
      }),
      false,
    );
    assert.equal(analyticsOptedOut({ doNotTrack: "1" }), true);
    assert.equal(analyticsOptedOut({ storageValue: "1" }), true);
    assert.equal(
      analyticsOptedOut({ cookie: "nl_analytics_opt_out=1" }),
      true,
    );
    assert.equal(
      vendorShareListingUrl("pest-control-of-naples"),
      "https://napleslist.com/services/pest-control-of-naples?utm_source=napleslist&utm_medium=share&utm_campaign=pest-control-of-naples",
    );
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.equal(urls.includes("https://napleslist.com/services/category/roofing"), false);
  });

  it("renders bold legal links instead of raw markdown", () => {
    for (const file of ["contact.md", "about.md"]) {
      const markdown = readFileSync(new URL(`../content/legal/${file}`, import.meta.url), "utf8");
      const html = renderToStaticMarkup(React.createElement("div", null, renderLegalMarkdown(markdown)));
      const text = html.replace(/<[^>]+>/g, " ");
      assert.equal(text.includes("**"), false, file);
      assert.equal(text.includes("]("), false, file);
      assert.equal(html.includes('href="mailto:hello@napleslist.com"'), true, file);
    }
  });
});

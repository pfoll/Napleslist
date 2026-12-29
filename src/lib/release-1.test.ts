import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { renderLegalMarkdown } from "./legal-markdown";
import { pestControlListings } from "../data/pest-control-listings";
import { seedVendors } from "../data/vendors";
import { getOpsStore } from "./ops-backend";
import { mergeOpsValue } from "./ops-sync";
import {
  readLatestReferralSnapshot,
  saveReferralSnapshot,
} from "./referral-store";
import { validateReferralSnapshot } from "./referral-snapshot";
import { showsFoundingPartnerSeal } from "./vendor-placement";
import { sanitizePublicVendor } from "./vendor-sanitize";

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
    assert.equal(
      seedVendors.some((vendor) => vendor.slug === "pest-solutions-plus"),
      false,
    );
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

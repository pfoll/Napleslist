import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import { resetBlobAccessForTests } from "./blob-access";
import { createMemoryOpsStore } from "./ops-backend-memory";
import { getOpsStore, setOpsStoreForTests } from "./ops-backend";
import { mergeOpsValue } from "./ops-sync";
import { referralAdminVendorRows } from "./referral-snapshot";
import {
  listVendors,
  ready,
  resetNaplesListStoreMemoryForTests,
} from "./store";
import { publishedSeedPublicVendors } from "./public-vendors";
import { sanitizePublicVendor } from "./vendor-sanitize";

afterEach(() => {
  resetBlobAccessForTests();
  resetNaplesListStoreMemoryForTests();
  setOpsStoreForTests(null);
});

describe("release 2 studio and listing QA", () => {
  it("lists every Studio vendor and fills missing snapshot counts with 0", () => {
    const rows = referralAdminVendorRows(
      seedVendors.map((vendor) => ({
        id: vendor.id,
        slug: vendor.slug,
        displayName: vendor.displayName,
      })),
      [],
    );
    assert.equal(rows.length, seedVendors.length);
    assert.ok(rows.length >= 69);
    assert.equal(rows[0]?.counts.profile_view, 0);
    const withCounts = referralAdminVendorRows(
      [
        { id: "v1", slug: "vicky-cleaning", displayName: "Vicky Cleaning" },
        { id: "v2", slug: "missing", displayName: "Missing Snapshot" },
      ],
      [
        {
          vendorId: "v1",
          slug: "vicky-cleaning",
          category: "Cleaning",
          counts: {
            profile_view: 4,
            call_click: 1,
            website_click: 0,
            quote_request: 0,
            sms_click: 0,
            newsletter_click: 0,
          },
          daily: [],
        },
      ],
    );
    assert.equal(withCounts.length, 2);
    assert.equal(withCounts[0]?.counts.profile_view, 4);
    assert.equal(withCounts[1]?.counts.profile_view, 0);
    const page = readFileSync(new URL("../app/admin/referrals/page.tsx", import.meta.url), "utf8");
    assert.equal(page.includes("vendors.slice(0, 12)"), false);
    assert.equal(page.includes("latest.snapshot.vendors.map"), false);
  });

  it("keeps SoakNoMore on the public catalog without the expired website", () => {
    const vendor = publishedSeedPublicVendors().find(
      (item) => item.slug === "soaknomore-water-damage-repair-naples",
    );
    assert.ok(vendor);
    assert.equal(vendor?.website, null);
    assert.equal(vendor?.phone, "(239) 977-2382");
  });

  it("publishes verified listing facts and no public ratings", () => {
    const published = Object.fromEntries(
      publishedSeedPublicVendors().map((vendor) => [vendor.slug, vendor]),
    );
    assert.equal(published["marquise-diamond-mobile-detail"]?.founded, "15 years");
    assert.match(
      published["marquise-diamond-mobile-detail"]?.address ?? "",
      /Suite B/,
    );
    assert.equal(published["freeze-the-heat"]?.license, "CAC1822946");
    assert.match(published["freeze-the-heat"]?.address ?? "", /2815 Pine Run Rd/);
    assert.match(
      published["lint-out-dryer-vent-air-duct-cleaning"]?.address ?? "",
      /11000 Terminal Access Road/,
    );
    assert.match(
      published["maritime-shine-detailing"]?.blurb ?? "",
      /teak restoration/,
    );
    for (const vendor of publishedSeedPublicVendors()) {
      assert.equal(vendor.rating, null);
      assert.equal(vendor.reviewCount, null);
      assert.equal(/stars|Google reviews/i.test(vendor.blurb), false, vendor.slug);
    }
    const dirty = sanitizePublicVendor({
      ...seedVendors[0]!,
      rating: 4.9,
      reviewCount: 22,
      blurb: "A Naples cleaner, rated 4.9 stars across 22 Google reviews.",
    });
    assert.equal(dirty.rating, null);
    assert.equal(dirty.reviewCount, null);
    assert.equal(/stars|Google reviews/i.test(dirty.blurb), false);
  });

  it("keeps a stored founding-pitch stage when the seed record is researched", async () => {
    const memory = createMemoryOpsStore();
    setOpsStoreForTests({
      ...memory,
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
    });
    const seed = seedVendors.find((vendor) => vendor.slug === "naples-air-duct-cleaning-pros");
    assert.ok(seed);
    await getOpsStore().put(
      "ops/napleslist-state.json",
      JSON.stringify({
        vendors: [{ ...seed, pipelineStage: "founding-pitch" }],
        applications: [],
        subscribers: [],
        exceptions: [],
        decisions: [],
        rules: [],
        metrics: [],
        interactions: [],
        ideas: [],
      }),
    );
    resetNaplesListStoreMemoryForTests();
    const vendors = await listVendors();
    const stored = vendors.find((vendor) => vendor.slug === "naples-air-duct-cleaning-pros");
    assert.equal(stored?.pipelineStage, "founding-pitch");
  });

  it("upserts vendors by id and decision makers by slug or company without dropping missing fields", async () => {
    setOpsStoreForTests(createMemoryOpsStore());
    const store = getOpsStore();
    await store.put(
      "ops/napleslist-state.json",
      JSON.stringify({
        vendors: [
          { id: "v1", slug: "vicky-cleaning", phone: "(239) 285-6103", blurb: "Keep me" },
        ],
        decisions: [],
        exceptions: [],
      }),
    );
    await store.put(
      "ops/vendor-decision-makers.json",
      JSON.stringify({
        records: [
          {
            companyName: "Existing Co",
            vendorSlug: "existing-co",
            contactName: "Pat",
            notes: "keep notes",
          },
        ],
        updatedAt: null,
      }),
    );

    const mergedState = (await mergeOpsValue(
      "napleslist-state",
      {
        vendors: [
          { id: "v1", slug: "vicky-cleaning", phone: "(239) 000-0000" },
          { id: "v-new", slug: "new-prospect" },
        ],
      },
      "upsert",
    )) as { vendors: Array<{ id: string; phone?: string; blurb?: string }> };
    assert.equal(mergedState.vendors.length, 2);
    assert.equal(mergedState.vendors[0]?.phone, "(239) 000-0000");
    assert.equal(mergedState.vendors[0]?.blurb, "Keep me");

    const mergedPeople = (await mergeOpsValue(
      "vendor-decision-makers",
      {
        records: [
          { vendorSlug: "existing-co", contactName: "Jordan" },
          { companyName: "New Co", vendorSlug: "new-co" },
        ],
      },
      "upsert",
    )) as { records: Array<{ contactName?: string; notes?: string; vendorSlug?: string }> };
    assert.equal(mergedPeople.records.length, 2);
    assert.equal(mergedPeople.records[0]?.contactName, "Jordan");
    assert.equal(mergedPeople.records[0]?.notes, "keep notes");

    const appendOnly = (await mergeOpsValue("napleslist-state", {
      vendors: [{ id: "v1", slug: "changed" }],
    })) as { vendors: Array<{ slug: string }> };
    assert.equal(appendOnly.vendors[0]?.slug, "vicky-cleaning");
  });

  it("keeps studio settings and vendor drafts when state is hydrated", async () => {
    const memory = createMemoryOpsStore();
    setOpsStoreForTests({
      ...memory,
      isConfigured: () => true,
      availability: () => ({ configured: true, available: true }),
    });
    await getOpsStore().put(
      "ops/napleslist-state.json",
      JSON.stringify({
        vendors: seedVendors.slice(0, 1),
        studioSettings: { quoA2pSmsApproved: true },
        vendorDrafts: {
          [seedVendors[0]!.id]: {
            channel: "email",
            to: "owner@example.com",
            subject: "Founding spot",
            body: "Operator draft",
            updatedAt: "2026-12-29T12:00:00.000Z",
          },
        },
        processedFollowUpSubmissions: ["sub-1"],
      }),
    );
    resetNaplesListStoreMemoryForTests();
    const state = await ready();
    assert.equal(state.studioSettings?.quoA2pSmsApproved, true);
    assert.equal(state.vendorDrafts?.[seedVendors[0]!.id]?.body, "Operator draft");
    assert.deepEqual(state.processedFollowUpSubmissions, ["sub-1"]);
  });

  it("dates privacy and terms December 29, 2026", () => {
    const privacy = readFileSync(new URL("../content/legal/privacy.md", import.meta.url), "utf8");
    const terms = readFileSync(new URL("../content/legal/terms.md", import.meta.url), "utf8");
    assert.match(privacy, /Effective date: December 29, 2026/);
    assert.match(privacy, /Last updated: December 29, 2026/);
    assert.match(terms, /Effective date: December 29, 2026/);
    assert.match(terms, /Last updated: December 29, 2026/);
  });
});

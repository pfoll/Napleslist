import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { COLLIER_COUNTY_CPC_ROWS, COLLIER_CPC_SNAPSHOT } from "../data/collier-county-cpc";
import { seedVendors } from "../data/vendors";
import {
  PREFERRED_BADGE_URL,
  ZERO_ACTIVITY_NOTE,
  buildVendorRoiHeyDraft,
  buildVendorRoiReceipt,
  formatMonthlyRoiReceipt,
  listingTierLabel,
  matchVendorCategoryCpc,
  vendorSeatPrice,
} from "./roi-receipt";
import { reportingMonthLabel } from "./studio-dates";
import type { Vendor } from "./types";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("\u2014"), false, label);
  assert.equal(value.includes("&md" + "ash;"), false, label);
}

function vendor(partial: Partial<Vendor> & Pick<Vendor, "category" | "listingTier">): Vendor {
  return {
    ...seedVendors[0]!,
    displayName: partial.displayName ?? "Sample Vendor",
    slug: partial.slug ?? "sample-vendor",
    email: partial.email ?? "owner@example.com",
    mrr: partial.mrr ?? 0,
    claimed: partial.claimed ?? false,
    pipelineStage: partial.pipelineStage ?? "founding-pitch",
    services: partial.services ?? [],
    demandCategory: partial.demandCategory ?? null,
    ...partial,
  };
}

describe("monthly vendor ROI receipt", () => {
  it("matches Collier County CPC for the key Demand Radar trades", () => {
    assert.equal(COLLIER_COUNTY_CPC_ROWS.length, 32);
    assert.equal(COLLIER_CPC_SNAPSHOT, "2026-12-26");

    const water = matchVendorCategoryCpc(
      vendor({ category: "Water Damage Restoration", listingTier: "basic" }),
    );
    const mold = matchVendorCategoryCpc(
      vendor({ category: "Mold Inspection & Remediation", listingTier: "basic" }),
    );
    const hvac = matchVendorCategoryCpc(
      vendor({ category: "HVAC", listingTier: "preferred" }),
    );
    const hvacLong = matchVendorCategoryCpc(
      vendor({ category: "AC Repair & HVAC Service", listingTier: "basic" }),
    );
    const painting = matchVendorCategoryCpc(
      vendor({ category: "Painting", listingTier: "basic" }),
    );
    const ducts = matchVendorCategoryCpc(
      vendor({ category: "Air Duct & Dryer Vent Cleaning", listingTier: "basic" }),
    );

    assert.equal(water.categoryCpc, 68.42);
    assert.equal(water.matchedCategory, "Water damage restoration");
    assert.equal(mold.categoryCpc, 79.04);
    assert.equal(hvac.categoryCpc, 49.37);
    assert.equal(hvacLong.categoryCpc, 49.37);
    assert.equal(painting.categoryCpc, 54.52);
    assert.equal(ducts.categoryCpc, 36.59);
    assert.equal(water.matchNote.includes("Water damage restoration"), true);
    assert.equal(water.matchNote.includes("$68.42"), true);

    const cleaning = matchVendorCategoryCpc(
      vendor({
        category: "Cleaning",
        listingTier: "basic",
        services: ["Residential Cleaning", "House Cleaning", "Maid Service"],
      }),
    );
    assert.equal(cleaning.matchedCategory, null);
    assert.equal(cleaning.categoryCpc, null);
    assert.equal(cleaning.matchNote.includes("Roof"), false);
  });

  it("computes Observed, Modeled, and Calculated math for active vendors", () => {
    const receipt = buildVendorRoiReceipt(
      vendor({
        displayName: "Water Pros",
        category: "Water Damage Restoration",
        listingTier: "preferred",
        mrr: 99,
      }),
      {
        profile_views: 18,
        call_clicks: 2,
        website_clicks: 1,
        quote_requests: 1,
      },
      COLLIER_COUNTY_CPC_ROWS,
      "December 2026",
    );

    assert.equal(receipt.observed.profileViews, 18);
    assert.equal(receipt.observed.phoneCalls, 2);
    assert.equal(receipt.observed.websiteClicks, 1);
    assert.equal(receipt.observed.quoteRequests, 1);
    assert.equal(receipt.observed.totalHighIntentActions, 4);
    assert.equal(receipt.observed.provenance.kind, "Observed");
    assert.equal(receipt.modeled.categoryCpc, 68.42);
    assert.equal(receipt.modeled.estimatedGoogleAdsValue, 273.68);
    assert.equal(
      receipt.modeled.formula,
      "4 high-intent actions x $68.42/click = $273.68",
    );
    assert.equal(receipt.modeled.provenance.kind, "Modeled");
    assert.equal(receipt.modeled.seatPrice.amount, 99);
    assert.equal(receipt.modeled.seatPrice.label.includes("Founding Preferred"), true);
    assert.equal(receipt.calculated.roiMultiple, 2.8);
    assert.equal(receipt.calculated.roiMultipleLabel, "2.8x Google Ads value");
    assert.equal(receipt.calculated.provenance.kind, "Calculated");
    assert.equal(receipt.zeroActivity, false);
    assert.equal(receipt.zeroActivityNote, null);
    assertNoEmDash("active receipt", receipt.copyText);
  });

  it("keeps zero-activity vendors honest with no fabricated multiple", () => {
    const receipt = buildVendorRoiReceipt(
      vendor({
        displayName: "Quiet HVAC",
        category: "HVAC",
        listingTier: "basic",
        claimed: false,
      }),
      {
        profile_views: 0,
        call_clicks: 0,
        website_clicks: 0,
        quote_requests: 0,
      },
      COLLIER_COUNTY_CPC_ROWS,
      "December 2026",
    );

    assert.equal(receipt.observed.profileViews, 0);
    assert.equal(receipt.observed.totalHighIntentActions, 0);
    assert.equal(receipt.modeled.estimatedGoogleAdsValue, 0);
    assert.equal(receipt.calculated.roiMultiple, null);
    assert.equal(receipt.zeroActivity, true);
    assert.equal(receipt.zeroActivityNote, ZERO_ACTIVITY_NOTE);
    assert.equal(receipt.copyText.includes("Profile Views: 0"), true);
    assert.equal(receipt.copyText.includes("Phone Calls: 0"), true);
    assert.equal(receipt.calculated.roiMultipleLabel.includes("2."), false);
    assert.equal(
      receipt.modeled.seatPrice.label.includes("Founding Preferred reference"),
      true,
    );
    assertNoEmDash("zero receipt", receipt.copyText);
  });

  it("labels Anchor, Standard Preferred, and unclaimed seat prices", () => {
    assert.equal(
      vendorSeatPrice({
        listingTier: "anchor",
        mrr: 349,
        claimed: true,
        pipelineStage: "active-preferred",
      }).label,
      "$349/mo Anchor",
    );
    assert.equal(
      vendorSeatPrice({
        listingTier: "preferred",
        mrr: 149,
        claimed: true,
        pipelineStage: "active-preferred",
      }).label,
      "$149/mo Standard Preferred",
    );
    assert.equal(
      vendorSeatPrice({
        listingTier: "preferred",
        mrr: 0,
        claimed: true,
        pipelineStage: "founding-pitch",
      }).label,
      "$99/mo Founding Preferred",
    );
    assert.equal(
      vendorSeatPrice({
        listingTier: "basic",
        mrr: 0,
        claimed: false,
        pipelineStage: "researched",
      }).isReference,
      true,
    );
  });

  it("builds a plain-English HEY draft from patrick@ with restricted-scope copy checks", () => {
    const receipt = buildVendorRoiReceipt(
      vendor({
        displayName: "Catalyst Air Conditioning",
        category: "HVAC",
        listingTier: "preferred",
        email: "info@catalystairconditioning.com",
      }),
      {
        profile_views: 9,
        call_clicks: 1,
        website_clicks: 2,
        quote_requests: 0,
      },
      COLLIER_COUNTY_CPC_ROWS,
      "December 2026",
    );
    const draft = buildVendorRoiHeyDraft(receipt, receipt.heyDraft.to);
    assert.equal(draft.from, "patrick@napleslist.com");
    assert.equal(draft.account, "920196");
    assert.equal(draft.subject, "December 2026 ROI receipt for Catalyst Air Conditioning");
    assert.equal(draft.body.startsWith("From: patrick@napleslist.com"), true);
    assert.equal(draft.body.includes("3 high-intent actions x $49.37/click"), true);
    assert.equal(draft.body.includes("Nothing in this draft has been sent."), true);
    assertNoEmDash("hey subject", draft.subject);
    assertNoEmDash("hey body", draft.body);
    const lower = `${draft.subject} ${draft.body}`.toLowerCase();
    assert.equal(lower.includes("din" + "ing"), false);
    assert.equal(lower.includes("restau" + "rant"), false);
    assert.equal(lower.includes("eat & drink"), false);
  });

  it("prints honest exact counters, including zeros, with profile URLs", () => {
    const seed = seedVendors.find((item) => item.slug === "catalyst-air-conditioning")!;
    const receipt = formatMonthlyRoiReceipt(
      seed,
      {
        profile_views: 0,
        call_clicks: 0,
        website_clicks: 0,
        quote_requests: 0,
      },
      COLLIER_COUNTY_CPC_ROWS,
      "December 2026",
    );
    assert.equal(receipt.includes("Profile Views: 0"), true);
    assert.equal(receipt.includes("Phone Calls: 0"), true);
    assert.equal(receipt.includes("Website Clicks: 0"), true);
    assert.equal(receipt.includes("Homeowner Quote Requests: 0"), true);
    assert.equal(
      receipt.includes(`Live profile: https://napleslist.com/services/${seed.slug}`),
      true,
    );
    assert.equal(receipt.includes(ZERO_ACTIVITY_NOTE), true);
    assertNoEmDash("formatted receipt", receipt);
  });

  it("keeps non-zero tracked counters exact and labels paid tiers", () => {
    const preferred = vendor({
      listingTier: "preferred",
      slug: "sample-preferred",
      displayName: "Sample Preferred",
      category: "Painting",
    });
    const receipt = formatMonthlyRoiReceipt(
      preferred,
      {
        profile_views: 12,
        call_clicks: 3,
        website_clicks: 4,
        quote_requests: 1,
      },
      COLLIER_COUNTY_CPC_ROWS,
      "December 2026",
    );
    assert.equal(listingTierLabel("preferred"), "Preferred Vendor");
    assert.equal(listingTierLabel("anchor"), "Category Anchor");
    assert.equal(listingTierLabel("basic"), "Free Directory Listing");
    assert.equal(receipt.includes("Profile Views: 12"), true);
    assert.equal(receipt.includes("Phone Calls: 3"), true);
    assert.equal(receipt.includes("Website Clicks: 4"), true);
    assert.equal(receipt.includes("Homeowner Quote Requests: 1"), true);
    assert.equal(receipt.includes("https://napleslist.com/services/sample-preferred"), true);
    assert.equal(PREFERRED_BADGE_URL.includes("founding-partner-2027-seal"), true);
    assertNoEmDash("nonzero receipt", receipt);
  });

  it("wires the drawer actions and keeps receipt copy free of em dashes", () => {
    const files = [
      "src/lib/roi-receipt.ts",
      "src/data/collier-county-cpc.ts",
      "src/components/admin/RoiReceiptModal.tsx",
      "src/components/admin/VendorStudio.tsx",
      "src/app/admin/vendors/page.tsx",
      "src/app/api/actions/hey-draft/route.ts",
    ];
    for (const relative of files) {
      const source = readFileSync(join(process.cwd(), relative), "utf8");
      assertNoEmDash(relative, source);
      const lower = source.toLowerCase();
      assert.equal(lower.includes("din" + "ing"), false, relative);
      assert.equal(lower.includes("restau" + "rant"), false, relative);
    }
    const drawer = readFileSync(
      join(process.cwd(), "src/components/admin/RoiReceiptModal.tsx"),
      "utf8",
    );
    assert.equal(drawer.includes("Draft Monthly ROI Receipt in HEY"), true);
    assert.equal(drawer.includes("Copy Receipt Text"), true);
    assert.equal(drawer.includes("Print View"), true);
    assert.equal(drawer.includes("/api/actions/hey-draft"), true);
    const hey = readFileSync(
      join(process.cwd(), "src/app/api/actions/hey-draft/route.ts"),
      "utf8",
    );
    assert.equal(hey.includes("save_hey_draft"), true);
    assert.equal(hey.includes("Do not send."), true);
    assert.equal(hey.includes("STUDIO_FOUNDER_FROM"), true);
  });
});

describe("ROI receipt reporting month", () => {
  it("pins the reporting month to America/New_York", () => {
    const lateUtcEvening = new Date("2027-01-01T04:30:00.000Z");
    assert.equal(reportingMonthLabel(lateUtcEvening), "December 2026");
    const january = new Date("2027-01-15T17:00:00.000Z");
    assert.equal(reportingMonthLabel(january), "January 2027");
  });
});

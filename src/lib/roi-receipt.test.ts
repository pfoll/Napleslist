import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import {
  PREFERRED_BADGE_URL,
  formatMonthlyRoiReceipt,
  listingTierLabel,
} from "./roi-receipt";

describe("monthly vendor ROI receipt", () => {
  it("prints honest exact counters, including zeros, with profile and badge URLs", () => {
    const vendor = seedVendors.find((item) => item.slug === "catalyst-air-conditioning")!;
    const receipt = formatMonthlyRoiReceipt(vendor, {
      profile_views: 0,
      call_clicks: 0,
      website_clicks: 0,
      quote_requests: 0,
    });
    assert.equal(receipt.includes("Profile Views: 0"), true);
    assert.equal(receipt.includes("Direct Call Clicks: 0"), true);
    assert.equal(receipt.includes("Website Clicks: 0"), true);
    assert.equal(receipt.includes("Quote Requests: 0"), true);
    assert.equal(
      receipt.includes(`Live profile: https://napleslist.com/services/${vendor.slug}`),
      true,
    );
    assert.equal(receipt.includes("—"), false);
    if (vendor.listingTier === "basic") {
      assert.equal(receipt.includes("Free Directory Listing"), true);
      assert.equal(receipt.includes("Upgrade to Preferred Vendor"), true);
    } else {
      assert.equal(receipt.includes(PREFERRED_BADGE_URL), true);
    }
  });

  it("keeps non-zero tracked counters exact and labels paid tiers", () => {
    const preferred = {
      ...seedVendors[0]!,
      listingTier: "preferred" as const,
      slug: "sample-preferred",
      displayName: "Sample Preferred",
    };
    const receipt = formatMonthlyRoiReceipt(preferred, {
      profile_views: 12,
      call_clicks: 3,
      website_clicks: 4,
      quote_requests: 1,
    });
    assert.equal(listingTierLabel("preferred"), "Preferred Vendor");
    assert.equal(listingTierLabel("anchor"), "Category Anchor");
    assert.equal(listingTierLabel("basic"), "Free Directory Listing");
    assert.equal(receipt.includes("Profile Views: 12"), true);
    assert.equal(receipt.includes("Direct Call Clicks: 3"), true);
    assert.equal(receipt.includes("Website Clicks: 4"), true);
    assert.equal(receipt.includes("Quote Requests: 1"), true);
    assert.equal(receipt.includes("Listing tier: Preferred Vendor"), true);
    assert.equal(receipt.includes(PREFERRED_BADGE_URL), true);
    assert.equal(receipt.includes("https://napleslist.com/services/sample-preferred"), true);
    assert.equal(receipt.includes("—"), false);
  });
});

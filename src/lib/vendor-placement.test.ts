import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import { sanitizePublicVendor } from "./vendor-sanitize";
import {
  isPaidFeaturedVendor,
  publicPlacementLabel,
  showsPreferredVendorBadge,
} from "./vendor-placement";
import type { Vendor } from "./types";

function vendor(overrides: Partial<Vendor>): Vendor {
  return {
    ...seedVendors[0]!,
    ...overrides,
  };
}

describe("paid placement badges", () => {
  it("never treats an unclaimed preferred or featured listing as paid placement", () => {
    const unclaimedPreferred = vendor({
      listingTier: "preferred",
      preferred: true,
      claimed: false,
    });
    const unclaimedFeatured = vendor({
      listingTier: "preferred",
      preferred: true,
      claimed: false,
      billingStatus: "active",
    });
    assert.equal(isPaidFeaturedVendor(unclaimedPreferred), false);
    assert.equal(showsPreferredVendorBadge(unclaimedPreferred), false);
    assert.equal(publicPlacementLabel(unclaimedPreferred), "Listed Directory Pro");
    const sanitized = sanitizePublicVendor(unclaimedFeatured);
    assert.equal(sanitized.listingTier, "basic");
    assert.equal(sanitized.preferred, false);
    assert.equal(showsPreferredVendorBadge(sanitized), false);
  });

  it("shows Preferred Vendor only for a claimed active preferred membership", () => {
    const claimed = vendor({
      listingTier: "preferred",
      preferred: true,
      claimed: true,
      billingStatus: "active",
    });
    assert.equal(isPaidFeaturedVendor(claimed), true);
    assert.equal(showsPreferredVendorBadge(claimed), true);
    const sanitized = sanitizePublicVendor(claimed);
    assert.equal(sanitized.listingTier, "preferred");
    assert.equal(sanitized.preferred, true);
    assert.equal(publicPlacementLabel(sanitized), "Paid placement: Preferred Vendor");
  });

  it("hides the badge when a claimed membership is not active", () => {
    const pastDue = vendor({
      listingTier: "preferred",
      preferred: true,
      claimed: true,
      billingStatus: "past_due",
    });
    assert.equal(isPaidFeaturedVendor(pastDue), false);
    assert.equal(sanitizePublicVendor(pastDue).listingTier, "basic");
  });

  it("keeps live seed listings free of public Preferred Vendor status", () => {
    for (const item of seedVendors) {
      const sanitized = sanitizePublicVendor(item);
      assert.equal(sanitized.claimed, false, item.slug);
      assert.equal(sanitized.listingTier, "basic", item.slug);
      assert.equal(sanitized.preferred, false, item.slug);
      assert.equal(showsPreferredVendorBadge(sanitized), false, item.slug);
    }
  });
});

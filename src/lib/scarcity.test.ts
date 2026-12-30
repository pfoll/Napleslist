import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "@/data/vendors";
import {
  FOUNDING_SEATS_PER_TRADE,
  scarcityCategories,
  scarcityGrid,
} from "@/lib/scarcity";
import {
  FEATURED_VENDOR_CATEGORIES,
  ROOFING_CATEGORY,
  TRADE_CATEGORIES,
} from "@/lib/types";

describe("founding seat scarcity", () => {
  it("treats Roofing as a founding-seat trade with the shared seat caps", () => {
    assert.equal(TRADE_CATEGORIES.includes(ROOFING_CATEGORY), true);
    assert.equal(FEATURED_VENDOR_CATEGORIES.includes(ROOFING_CATEGORY), true);
    assert.equal(FOUNDING_SEATS_PER_TRADE.anchor, 1);
    assert.equal(FOUNDING_SEATS_PER_TRADE.preferred, 1);
    assert.equal(FOUNDING_SEATS_PER_TRADE.total, 2);

    const categories = scarcityCategories(seedVendors);
    assert.equal(categories.includes(ROOFING_CATEGORY), true);
    // Seed historically listed 20 founding trades; Roofing as a core trade makes 21.
    assert.equal(categories.length, 21);

    const roofing = scarcityGrid(seedVendors).find(
      (row) => row.category === ROOFING_CATEGORY,
    );
    assert.ok(roofing);
    assert.equal(roofing!.foundingAnchorOpen, FOUNDING_SEATS_PER_TRADE.anchor);
    assert.equal(roofing!.foundingPreferredOpen, FOUNDING_SEATS_PER_TRADE.preferred);
    assert.equal(roofing!.foundingSeatsOpen, FOUNDING_SEATS_PER_TRADE.total);
  });
});

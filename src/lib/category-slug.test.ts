import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeServiceCategories,
  categoryToSlug,
  slugToCategory,
  vendorsInCategory,
} from "./category-slug";
import { seedVendors } from "../data/vendors";
import type { Vendor } from "./types";

function vendor(overrides: Partial<Vendor>): Vendor {
  return {
    ...seedVendors[0]!,
    ...overrides,
  };
}

describe("category slug normalization", () => {
  it("turns Air Duct & Dryer Vent Cleaning into a clean slug", () => {
    assert.equal(
      categoryToSlug("Air Duct & Dryer Vent Cleaning"),
      "air-duct-dryer-vent-cleaning",
    );
  });

  it("strips ampersands, collapses hyphens, and lowercases", () => {
    assert.equal(categoryToSlug("  Stone & Countertops  "), "stone-countertops");
    assert.equal(categoryToSlug("Impact Windows & Doors"), "impact-windows-doors");
    assert.equal(categoryToSlug("Lawn & Landscaping"), "lawn-landscaping");
  });

  it("resolves slugs back to live and seed categories", () => {
    const categories = activeServiceCategories([
      ...seedVendors,
      vendor({
        id: "v-air",
        slug: "absolute-air-duct-cleaning",
        category: "Air Duct & Dryer Vent Cleaning",
        displayName: "Absolute Air Duct Cleaning",
      }),
    ]);
    assert.equal(
      slugToCategory("air-duct-dryer-vent-cleaning", categories),
      "Air Duct & Dryer Vent Cleaning",
    );
    assert.equal(slugToCategory("hvac", categories), "HVAC");
    assert.equal(slugToCategory("home-watch", categories), "Home Watch");
    assert.equal(slugToCategory("stone-countertops", categories), "Stone & Countertops");
  });

  it("orders category vendors Anchor, Preferred, then Basic", () => {
    const ordered = vendorsInCategory(
      [
        vendor({ id: "b", slug: "basic-air", displayName: "Basic Air", listingTier: "basic", category: "Air Duct & Dryer Vent Cleaning" }),
        vendor({ id: "p", slug: "pref-air", displayName: "Preferred Air", listingTier: "preferred", category: "Air Duct & Dryer Vent Cleaning" }),
        vendor({ id: "a", slug: "anchor-air", displayName: "Anchor Air", listingTier: "anchor", category: "Air Duct & Dryer Vent Cleaning" }),
      ],
      "Air Duct & Dryer Vent Cleaning",
    );
    assert.deepEqual(
      ordered.map((item) => item.listingTier),
      ["anchor", "preferred", "basic"],
    );
  });
});

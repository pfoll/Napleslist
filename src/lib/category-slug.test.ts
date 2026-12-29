import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeServiceCategories,
  categoryToSlug,
  slugToCategory,
  vendorBelongsToCategory,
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

  it("keeps Hansen Painting in Painting and off Roofing", () => {
    const hansen = seedVendors.find(
      (item) => item.slug === "hansen-painting-hansen-painting-inc",
    );
    assert.ok(hansen);
    assert.equal(hansen?.id, "v2");
    assert.equal(hansen.category, "Painting");
    assert.equal(vendorBelongsToCategory(hansen!, "Painting"), true);
    assert.equal(vendorBelongsToCategory(hansen!, "Roofing"), false);
    assert.equal(
      vendorsInCategory(seedVendors, "Roofing").some(
        (item) => item.slug === "hansen-painting-hansen-painting-inc",
      ),
      false,
    );
  });

  it("keeps Terra Garden in Lawn and off Pest Control", () => {
    const terra = seedVendors.find((item) => item.slug === "terra-garden-solutions");
    assert.ok(terra);
    assert.equal(terra?.id, "v-1798326579065");
    assert.equal(terra?.category, "Lawn & Landscaping");
    assert.equal(terra?.phone, "(239) 529-6305");
    assert.equal(terra?.serviceArea, "Bonita Springs, FL; Naples, FL");
    assert.equal(vendorBelongsToCategory(terra!, "Lawn & Landscaping"), true);
    assert.equal(vendorBelongsToCategory(terra!, "Pest Control"), false);
    assert.equal(terra?.blurb.includes("329-7657"), false);
    assert.equal(
      vendorsInCategory(seedVendors, "Pest Control").some(
        (item) => item.slug === "terra-garden-solutions",
      ),
      false,
    );
    assert.equal(
      vendorsInCategory(seedVendors, "Lawn & Landscaping").some(
        (item) => item.slug === "terra-garden-solutions",
      ),
      true,
    );
  });
});

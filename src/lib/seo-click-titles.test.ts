import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCategoryPageUpgrade } from "../data/category-page-upgrades";
import { seedVendors } from "../data/vendors";
import {
  categoryPageDescription,
  categoryPageIntro,
  categoryPageTitle,
  metaCharCount,
  vendorProfileDescription,
  vendorProfileTitle,
} from "./seo";

describe("SEO click titles for pool and ranked profiles", () => {
  it("retargets the pool category around repairs and maintenance", () => {
    const upgrade = getCategoryPageUpgrade("pool");
    assert.ok(upgrade);
    assert.equal(
      categoryPageTitle("Pool"),
      "Pool Repairs & Maintenance in Naples, FL | Naples List",
    );
    assert.equal(
      categoryPageDescription("Pool"),
      "Find Naples pool repairs and pool maintenance listings. Compare weekly service, green-to-clean recovery, and equipment repairs for Collier County homes.",
    );
    assert.equal(upgrade?.h1, "Pool Repairs and Maintenance in Naples, FL");
    assert.match(categoryPageIntro("Pool"), /pool repairs/i);
    assert.match(categoryPageIntro("Pool"), /pool maintenance/i);
    assert.equal(metaCharCount(categoryPageTitle("Pool")) <= 60, true);
    assert.equal(metaCharCount(categoryPageDescription("Pool")) <= 155, true);
    assert.equal(categoryPageTitle("Pool").includes("\u2014"), false);
    assert.equal(categoryPageDescription("Pool").includes("\u2014"), false);
    assert.equal(/\bvetted\b/i.test(categoryPageDescription("Pool")), false);
  });

  it("sharpens Water Damage Naples and Hansen Painting profile SEO", () => {
    const water = seedVendors.find((vendor) => vendor.slug === "water-damage-naples")!;
    const hansen = seedVendors.find(
      (vendor) => vendor.slug === "hansen-painting-hansen-painting-inc",
    )!;

    assert.equal(
      vendorProfileTitle(water),
      "Water Damage Naples | Restoration in Naples, FL",
    );
    assert.equal(
      vendorProfileDescription(water),
      "Water Damage Naples handles water cleanup, mitigation, extraction, and mold remediation in Naples, FL. Call (239) 429-0953.",
    );
    assert.equal(
      vendorProfileTitle(hansen),
      "Hansen Painting Inc. | Naples Painters Since 1987",
    );
    assert.equal(
      vendorProfileDescription(hansen),
      "Hansen Painting Inc. has served Naples since 1987 with interior, exterior, and cabinet painting in Park Shore, Pelican Bay, Old Naples, and Marco Island.",
    );

    for (const vendor of [water, hansen]) {
      const title = vendorProfileTitle(vendor);
      const description = vendorProfileDescription(vendor);
      assert.equal(metaCharCount(title) <= 60, true, title);
      assert.equal(metaCharCount(description) <= 155, true, description);
      assert.equal(title.includes("\u2014"), false, title);
      assert.equal(description.includes("\u2014"), false, description);
      assert.equal(/\bvetted\b/i.test(`${title} ${description}`), false, vendor.slug);
      assert.equal(/\b\d(?:\.\d)?\s*stars?\b/i.test(description), false, vendor.slug);
      assert.equal(/\b\d+\s+reviews?\b/i.test(description), false, vendor.slug);
    }

    assert.equal(vendorProfileDescription(water).includes("24/7"), false);
    assert.equal(hansen.sealIssued === true, false);
    assert.equal(/\bseal\b/i.test(vendorProfileDescription(hansen)), false);
  });
});

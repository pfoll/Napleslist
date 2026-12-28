import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import {
  buildSitemapEntries,
  categoryItemListJsonLd,
  localBusinessJsonLd,
  robotsConfig,
  vendorProfileTitle,
} from "./seo";
import { upsertVendor } from "./store";
import type { Vendor } from "./types";

describe("sitemap and robots", () => {
  it("includes core pages, newsletter issues, seed categories, and seed vendors", () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/"));
    assert.ok(urls.includes("https://napleslist.com/services"));
    assert.ok(urls.includes("https://napleslist.com/for-vendors"));
    assert.ok(urls.includes("https://napleslist.com/newsletter"));
    assert.ok(urls.includes("https://napleslist.com/newsletter/1"));
    for (const slug of [
      "pelican-bay",
      "park-shore",
      "old-naples",
      "north-naples",
      "briarwood",
      "port-royal",
    ]) {
      assert.ok(urls.includes(`https://napleslist.com/neighborhoods/${slug}`));
    }
    for (const slug of ["2", "3", "4", "5", "6", "7", "8"]) {
      assert.equal(urls.includes(`https://napleslist.com/newsletter/${slug}`), false);
    }
    assert.ok(urls.includes("https://napleslist.com/services/category/hvac"));
    assert.ok(urls.includes("https://napleslist.com/services/category/air-duct-dryer-vent-cleaning"));
    assert.ok(urls.includes("https://napleslist.com/services/catalyst-air-conditioning"));
    for (const url of urls) {
      assert.equal(url.includes("eat-and-drink"), false);
      assert.equal(url.includes("eat-drink"), false);
      assert.equal(url.includes("dining"), false);
      assert.equal(url.includes("restaurant"), false);
    }
  });

  it("picks up newly stored vendors and their category pages", async () => {
    const vendor: Vendor = {
      ...seedVendors[0]!,
      id: "v-seo-air-duct",
      slug: "absolute-air-duct-cleaning",
      name: "Absolute Air Duct Cleaning",
      displayName: "Absolute Air Duct Cleaning",
      category: "Air Duct & Dryer Vent Cleaning",
      blurb: "Air duct and dryer vent cleaning serving Naples.",
    };
    await upsertVendor(vendor);
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/services"));
    assert.ok(urls.includes("https://napleslist.com/services/category/air-duct-dryer-vent-cleaning"));
    assert.ok(urls.includes("https://napleslist.com/services/absolute-air-duct-cleaning"));
    for (const url of urls) {
      assert.equal(/eat-and-drink|eat-drink|dining|restaurant/i.test(url), false);
    }
  });

  it("allows public crawling and points at the production sitemap", async () => {
    const config = robots();
    assert.deepEqual(config, robotsConfig());
    const rules = Array.isArray(config.rules) ? config.rules[0] : config.rules;
    assert.equal(rules?.allow, "/");
    assert.deepEqual(rules?.disallow, ["/admin", "/api/"]);
    assert.equal(config.sitemap, "https://napleslist.com/sitemap.xml");
  });
});

describe("vendor and category structured data", () => {
  it("builds a unique Naples vendor title and LocalBusiness JSON-LD", () => {
    const vendor = seedVendors.find((item) => item.slug === "catalyst-air-conditioning")!;
    assert.equal(
      vendorProfileTitle(vendor),
      "Catalyst Air Conditioning - HVAC in Naples, FL | Naples List",
    );
    const jsonLd = localBusinessJsonLd({
      ...vendor,
      rating: 4.9,
      reviewCount: 128,
    });
    assert.equal(jsonLd["@type"], "LocalBusiness");
    assert.equal(jsonLd.areaServed, "Naples, FL");
    assert.equal(jsonLd.telephone, vendor.phone);
    assert.deepEqual(jsonLd.aggregateRating, {
      "@type": "AggregateRating",
      ratingValue: 4.9,
      reviewCount: 128,
    });
  });

  it("lists category vendors in ItemList JSON-LD", () => {
    const vendors = seedVendors.filter((item) => item.category === "HVAC");
    const jsonLd = categoryItemListJsonLd("HVAC", vendors);
    assert.equal(jsonLd["@type"], "ItemList");
    assert.equal(jsonLd.numberOfItems, vendors.length);
    assert.equal(
      jsonLd.itemListElement[0]?.url.startsWith("https://napleslist.com/services/"),
      true,
    );
  });
});

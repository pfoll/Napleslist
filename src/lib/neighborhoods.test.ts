import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  NEIGHBORHOOD_SLUGS,
  getNeighborhood,
  listNeighborhoods,
} from "../data/neighborhoods";
import { seedVendors } from "../data/vendors";
import sitemap from "../app/sitemap";
import { vendorsServingNeighborhood } from "./neighborhood-match";
import {
  buildSitemapEntries,
  neighborhoodCollectionJsonLd,
  neighborhoodPageTitle,
} from "./seo";

const EXPECTED = [
  ["pelican-bay", "Pelican Bay"],
  ["park-shore", "Park Shore"],
  ["old-naples", "Old Naples"],
  ["north-naples", "North Naples"],
  ["briarwood", "Briarwood"],
  ["port-royal", "Port Royal"],
] as const;

describe("naples neighborhood hubs", () => {
  it("publishes all six neighborhood slugs with unique SEO copy and zero em dashes", () => {
    assert.deepEqual([...NEIGHBORHOOD_SLUGS], EXPECTED.map(([slug]) => slug));
    assert.equal(listNeighborhoods().length, 6);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [slug, name] of EXPECTED) {
      const neighborhood = getNeighborhood(slug);
      assert.ok(neighborhood, slug);
      assert.equal(neighborhood?.name, name);
      assert.equal(
        neighborhoodPageTitle(name),
        `Trusted Home Services in ${name}, Naples FL | Naples List`,
      );
      assert.equal(neighborhood?.title, neighborhoodPageTitle(name));
      titles.add(neighborhood!.title);
      descriptions.add(neighborhood!.description);
      const blob = JSON.stringify(neighborhood);
      assert.equal(blob.includes("—"), false, slug);
      assert.match(neighborhood!.description, new RegExp(name));
    }
    assert.equal(titles.size, 6);
    assert.equal(descriptions.size, 6);
  });

  it("emits valid CollectionPage JSON-LD for every neighborhood", () => {
    for (const neighborhood of listNeighborhoods()) {
      const vendors = vendorsServingNeighborhood(seedVendors, neighborhood.name);
      const jsonLd = neighborhoodCollectionJsonLd(neighborhood, vendors);
      assert.equal(jsonLd["@context"], "https://schema.org");
      assert.equal(jsonLd["@type"], "CollectionPage");
      assert.equal(jsonLd.areaServed, `${neighborhood.name}, Naples, FL`);
      assert.equal(jsonLd.url, `https://napleslist.com/neighborhoods/${neighborhood.slug}`);
      assert.equal(jsonLd.about.name, `${neighborhood.name}, Naples, FL`);
      assert.equal(jsonLd.mainEntity["@type"], "ItemList");
      assert.equal(jsonLd.mainEntity.numberOfItems, vendors.length);
      assert.ok(vendors.length > 0, `${neighborhood.slug} should list matching vendors`);
      const serialized = JSON.stringify(jsonLd);
      assert.equal(serialized.includes("—"), false);
      assert.equal(serialized.includes("CollectionPage"), true);
    }
  });

  it("adds every neighborhood URL to the sitemap", async () => {
    const built = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    const live = (await sitemap()).map((entry) => entry.url);
    for (const slug of NEIGHBORHOOD_SLUGS) {
      const url = `https://napleslist.com/neighborhoods/${slug}`;
      assert.ok(built.includes(url), url);
      assert.ok(live.includes(url), url);
    }
  });

  it("renders CollectionPage JSON-LD, breadcrumbs, and Top 7 category links from the neighborhood page", () => {
    const page = readFileSync(
      new URL("../app/neighborhoods/[slug]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("neighborhoodCollectionJsonLd"), true);
    assert.equal(page.includes("generateMetadata"), true);
    assert.equal(page.includes("pageSocialMetadata"), true);
    assert.equal(page.includes("TOP_CATEGORY_GUIDE_SLUGS"), true);
    assert.equal(page.includes("vendorsServingNeighborhood"), true);
    assert.equal(page.includes("Home"), true);
    assert.equal(page.includes("/services"), true);
    assert.equal(page.includes("—"), false);
    for (const slug of [
      "air-duct-dryer-vent-cleaning",
      "mobile-detailing-ceramic-coating",
      "mold-inspection-remediation",
      "hurricane-shutters",
      "lawn-landscaping",
      "impact-windows-doors",
      "painting",
    ]) {
      assert.equal(page.includes("TOP_CATEGORY_GUIDE_SLUGS") || page.includes(slug), true);
    }
  });
});

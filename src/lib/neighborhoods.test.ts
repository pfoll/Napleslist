import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  NEIGHBORHOOD_SLUGS,
  getNeighborhood,
  CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
  listCrossLinkNeighborhoods,
  listNeighborhoods,
  neighborhoodCopyText,
  otherNeighborhoods,
} from "../data/neighborhoods";
import { seedVendors } from "../data/vendors";
import sitemap from "../app/sitemap";
import {
  neighborhoodPairwiseVendorOverlap,
  selectNeighborhoodVendors,
  vendorsServingNeighborhood,
} from "./neighborhood-match";
import { neighborhoodWordOverlap } from "./neighborhood-overlap";
import {
  buildSitemapEntries,
  neighborhoodCollectionJsonLd,
  neighborhoodFaqJsonLd,
  neighborhoodPageTitle,
} from "./seo";
import type { Vendor } from "./types";

const EXPECTED = [
  ["pelican-bay", "Pelican Bay"],
  ["park-shore", "Park Shore"],
  ["old-naples", "Old Naples"],
  ["north-naples", "North Naples"],
  ["briarwood", "Briarwood"],
  ["port-royal", "Port Royal"],
  ["golden-gate-estates", "Golden Gate Estates"],
  ["east-naples", "East Naples"],
  ["marco-island", "Marco Island"],
] as const;

const FIXTURE_CATEGORIES = [
  "HVAC",
  "Cleaning",
  "Electrical",
  "Handyman",
  "Painting",
  "Outdoor Lighting",
  "Pool",
  "Pavers",
  "Tree Services",
  "Remodeling",
  "Stone & Countertops",
  "Air Duct & Dryer Vent Cleaning",
  "Hurricane Shutters",
  "Impact Windows & Doors",
  "Lawn & Landscaping",
  "Mobile Detailing & Ceramic Coating",
  "Mold Inspection & Remediation",
];

function fixtureCatalog(count = 58): Vendor[] {
  return Array.from({ length: count }, (_, index) => {
    const seed = seedVendors[index % seedVendors.length]!;
    const listingTier = index < 6 ? "anchor" : index < 18 ? "preferred" : "basic";
    return {
      ...seed,
      id: `fixture-${index + 1}`,
      slug: `fixture-vendor-${index + 1}`,
      name: `Fixture Vendor ${index + 1}`,
      displayName: `Fixture Vendor ${index + 1}`,
      category: FIXTURE_CATEGORIES[index % FIXTURE_CATEGORIES.length]!,
      listingTier,
      preferred: listingTier !== "basic",
      rating: 3.4 + (index % 16) / 10,
      reviewCount: 8 + index,
      serviceArea: "Naples, FL",
      blurb: `Naples fixture listing ${index + 1} for curated neighborhood tests.`,
    };
  });
}

describe("naples neighborhood hubs", () => {
  it("publishes all neighborhood slugs with unique SEO copy and zero em dashes", () => {
    assert.deepEqual([...NEIGHBORHOOD_SLUGS], EXPECTED.map(([slug]) => slug));
    assert.equal(listNeighborhoods().length, 9);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const [slug, name] of EXPECTED) {
      const neighborhood = getNeighborhood(slug);
      assert.ok(neighborhood, slug);
      assert.equal(neighborhood?.name, name);
      if (slug === "marco-island") {
        assert.equal(neighborhood?.title, "Home Services on Marco Island, FL | Naples List");
      } else if (slug === "golden-gate-estates") {
        assert.equal(
          neighborhood?.title,
          "Home Services in Golden Gate Estates, Naples | Naples List",
        );
      } else {
        assert.equal(
          neighborhoodPageTitle(name),
          `Home Services in ${name}, Naples FL | Naples List`,
        );
        assert.equal(neighborhood?.title, neighborhoodPageTitle(name));
      }
      titles.add(neighborhood!.title);
      descriptions.add(neighborhood!.description);
      const blob = JSON.stringify(neighborhood);
      assert.equal(blob.includes("—"), false, slug);
      assert.match(neighborhood!.description, new RegExp(name));
      assert.equal(neighborhood!.faqs.length, 3, slug);
      assert.ok(neighborhood!.priorityCategories.length >= 4, slug);
      assert.ok(neighborhood!.relatedGuideSlugs.length >= 3, slug);
    }
    assert.equal(titles.size, 9);
    assert.equal(descriptions.size, 9);
  });

  it("keeps pairwise neighborhood copy overlap strictly under 35 percent", () => {
    const hubs = listNeighborhoods();
    const questions = new Set<string>();
    for (const neighborhood of hubs) {
      for (const faq of neighborhood.faqs) {
        assert.equal(questions.has(faq.question), false, faq.question);
        questions.add(faq.question);
        assert.equal(faq.question.includes("—"), false);
        assert.equal(faq.answer.includes("—"), false);
      }
    }
    assert.equal(questions.size, 27);

    for (let i = 0; i < hubs.length; i += 1) {
      for (let j = i + 1; j < hubs.length; j += 1) {
        const left = hubs[i]!;
        const right = hubs[j]!;
        const overlap = neighborhoodWordOverlap(
          neighborhoodCopyText(left),
          neighborhoodCopyText(right),
        );
        assert.ok(
          overlap < 0.35,
          `${left.slug} vs ${right.slug} overlap ${overlap.toFixed(3)}`,
        );
      }
    }
  });

  it("slices each hub to 8-12 vendors instead of dumping the full catalog", () => {
    const catalog = fixtureCatalog(58);
    assert.equal(catalog.length, 58);
    const slices = listNeighborhoods().map((neighborhood) => {
      const serving = vendorsServingNeighborhood(catalog, neighborhood.name);
      const selected = selectNeighborhoodVendors(catalog, neighborhood, 10);
      assert.equal(serving.length, 58, neighborhood.slug);
      assert.ok(selected.length >= 8 && selected.length <= 12, neighborhood.slug);
      assert.notEqual(selected.length, 58);
      assert.equal(new Set(selected.map((vendor) => vendor.id)).size, selected.length);
      return { slug: neighborhood.slug, ids: selected.map((vendor) => vendor.slug).sort().join(",") };
    });

    const seedSlices = listNeighborhoods().map((neighborhood) =>
      selectNeighborhoodVendors(seedVendors, neighborhood, 10),
    );
    for (const slice of seedSlices) {
      assert.ok(slice.length >= 8 && slice.length <= 12);
      assert.ok(slice.length < seedVendors.length || seedVendors.length <= 12);
    }

    const uniqueSeedSets = new Set(
      seedSlices.map((slice) => slice.map((vendor) => vendor.slug).sort().join(",")),
    );
    assert.ok(uniqueSeedSets.size >= 4, "hubs should not all show the identical vendor cards");

    const uniqueFixtureSets = new Set(slices.map((slice) => slice.ids));
    assert.ok(uniqueFixtureSets.size >= 4, "fixture hubs should keep distinct category mixes");
  });

  it("keeps every neighborhood pair at most 4 shared vendors out of 10", () => {
    const catalogs = [seedVendors, fixtureCatalog(58)];
    for (const catalog of catalogs) {
      const pairs = neighborhoodPairwiseVendorOverlap(catalog, 10);
      assert.equal(pairs.length, 36);
      for (const pair of pairs) {
        const left = selectNeighborhoodVendors(catalog, pair.left, 10);
        const right = selectNeighborhoodVendors(catalog, pair.right, 10);
        assert.equal(left.length, 10, pair.left);
        assert.equal(right.length, 10, pair.right);
        assert.ok(
          pair.shared <= 4,
          `${pair.left} vs ${pair.right} shared ${pair.shared}`,
        );
      }
    }
  });

  it("emits valid CollectionPage and FAQPage JSON-LD for every neighborhood", () => {
    for (const neighborhood of listNeighborhoods()) {
      const vendors = selectNeighborhoodVendors(seedVendors, neighborhood, 10);
      const jsonLd = neighborhoodCollectionJsonLd(neighborhood, vendors);
      const faqJsonLd = neighborhoodFaqJsonLd(neighborhood.faqs);
      assert.equal(jsonLd["@context"], "https://schema.org");
      assert.equal(jsonLd["@type"], "CollectionPage");
      const areaServed =
        neighborhood.slug === "marco-island"
          ? "Marco Island, FL"
          : `${neighborhood.name}, Naples, FL`;
      assert.equal(jsonLd.areaServed, areaServed);
      assert.equal(jsonLd.url, `https://napleslist.com/neighborhoods/${neighborhood.slug}`);
      assert.equal(jsonLd.about.name, areaServed);
      assert.equal(jsonLd.mainEntity["@type"], "ItemList");
      assert.equal(jsonLd.mainEntity.numberOfItems, vendors.length);
      assert.ok(vendors.length >= 8 && vendors.length <= 12, neighborhood.slug);
      assert.equal(faqJsonLd["@type"], "FAQPage");
      assert.equal(faqJsonLd.mainEntity.length, 3);
      const serialized = `${JSON.stringify(jsonLd)}${JSON.stringify(faqJsonLd)}`;
      assert.equal(serialized.includes("—"), false);
      assert.equal(serialized.includes("CollectionPage"), true);
      assert.equal(serialized.includes("FAQPage"), true);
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

  it("renders curated vendors, FAQs, CollectionPage JSON-LD, and per-hub trade links", () => {
    const page = readFileSync(
      new URL("../app/neighborhoods/[slug]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("neighborhoodCollectionJsonLd"), true);
    assert.equal(page.includes("neighborhoodFaqJsonLd"), true);
    assert.equal(page.includes("generateMetadata"), true);
    assert.equal(page.includes("pageSocialMetadata"), true);
    assert.equal(page.includes("indexableTradeLinksForNeighborhood"), true);
    assert.equal(page.includes("relatedGuides"), true);
    assert.equal(page.includes("Related guides"), true);
    assert.equal(page.includes("selectNeighborhoodVendors"), true);
    assert.equal(page.includes("View all {publicVendors.length} Naples home-service pros"), true);
    assert.equal(page.includes("/neighborhoods"), true);
    assert.equal(page.includes("TOP_CATEGORY_GUIDE_SLUGS"), false);
    assert.equal(page.includes("—"), false);
  });

  it("keeps the gated hub published and off shared cross-link lists", () => {
    assert.equal(listNeighborhoods().length, 9);
    assert.ok(
      listNeighborhoods().some(
        (neighborhood) => neighborhood.slug === CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
      ),
    );
    assert.equal(
      listCrossLinkNeighborhoods().some(
        (neighborhood) => neighborhood.slug === CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
      ),
      false,
    );
    assert.equal(
      otherNeighborhoods("north-naples").some(
        (neighborhood) => neighborhood.slug === CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
      ),
      false,
    );
  });
});

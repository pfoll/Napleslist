import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { listNeighborhoods } from "../data/neighborhoods";
import { seedVendors } from "../data/vendors";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorsInCategory,
} from "./category-slug";
import {
  categoryNeighborhoodHubLinks,
  indexableTradeLinksForNeighborhood,
  listingHref,
  listingInternalLinks,
  listingLinkLabel,
  neighborhoodHubLinksForVendor,
  tradeHubLinkForVendor,
} from "./internal-linking";
import { selectNeighborhoodVendors } from "./neighborhood-match";
import { categoryPageShouldNoindex } from "./seo";
import { sitemapPathsMissingInbound } from "./sitemap-inbound-links";
import { sanitizePublicVendor } from "./vendor-sanitize";
import type { Vendor } from "./types";

const publicVendors = seedVendors.map((vendor) =>
  sanitizePublicVendor(vendor),
) as Vendor[];

describe("internal linking hubs", () => {
  it("gives every public listing at least one trade hub and one neighborhood hub", () => {
    for (const vendor of publicVendors) {
      const links = listingInternalLinks(vendor);
      assert.ok(links.trade.href.startsWith("/services/category/"), vendor.slug);
      assert.match(links.trade.label, /\S/, `${vendor.slug} trade label`);
      assert.notEqual(links.trade.label, links.trade.href, vendor.slug);
      assert.ok(
        links.neighborhoods.length >= 1,
        `${vendor.slug} needs a neighborhood hub`,
      );
      for (const link of links.neighborhoods) {
        assert.ok(
          link.href.startsWith("/neighborhoods/"),
          `${vendor.slug} -> ${link.href}`,
        );
        assert.match(link.label, /\S/, `${vendor.slug} neighborhood label`);
        assert.notEqual(link.label, link.href, vendor.slug);
        const slug = link.href.replace("/neighborhoods/", "");
        assert.ok(
          listNeighborhoods().some((hub) => hub.slug === slug),
          `unknown neighborhood ${slug}`,
        );
      }
      assert.equal(
        tradeHubLinkForVendor(vendor)?.href,
        `/services/category/${categoryToSlug(vendor.category)}`,
      );
      assert.ok(neighborhoodHubLinksForVendor(vendor).length >= 1);
    }
  });

  it("keeps trade hubs indexable for categories that have public listings", () => {
    for (const category of activeServiceCategories(publicVendors)) {
      const members = vendorsInCategory(publicVendors, category);
      if (members.length === 0) {
        // Empty pest/roofing hubs stay noindex; other empty hubs are out of
        // listing-link scope and must not be required from public listings.
        if (categoryPageShouldNoindex(category, 0)) {
          assert.equal(
            publicVendors.some(
              (vendor) => categoryToSlug(vendor.category) === categoryToSlug(category),
            ),
            false,
            `${category} noindex hubs must not have public listings`,
          );
        }
        continue;
      }
      assert.equal(
        categoryPageShouldNoindex(category, members.length),
        false,
        category,
      );
      const listingHrefs = members.map((vendor) => listingHref(vendor));
      assert.ok(listingHrefs.length >= 1, category);
      for (const href of listingHrefs) {
        const slug = href.replace("/services/", "");
        assert.ok(
          publicVendors.some((vendor) => vendor.slug === slug),
          `${category} lists missing ${slug}`,
        );
      }
    }
  });

  it("resolves every hub listing link to a real public listing path", () => {
    const publicSlugs = new Set(publicVendors.map((vendor) => vendor.slug));
    const counts = new Map<string, number>();
    for (const category of activeServiceCategories(publicVendors)) {
      counts.set(
        categoryToSlug(category),
        vendorsInCategory(publicVendors, category).length,
      );
    }

    for (const hub of listNeighborhoods()) {
      const slice = selectNeighborhoodVendors(publicVendors, hub, 10);
      for (const vendor of slice) {
        assert.ok(publicSlugs.has(vendor.slug), `${hub.slug} -> ${vendor.slug}`);
        assert.equal(listingHref(vendor), `/services/${vendor.slug}`);
        assert.ok(
          listingLinkLabel(vendor).includes(vendor.displayName),
          listingLinkLabel(vendor),
        );
      }

      const tradeLinks = indexableTradeLinksForNeighborhood(hub, counts);
      for (const link of tradeLinks) {
        assert.ok(link.href.startsWith("/services/category/"));
        const slug = link.href.replace("/services/category/", "");
        const category = activeServiceCategories(publicVendors).find(
          (item) => categoryToSlug(item) === slug,
        );
        if (!category) continue;
        assert.equal(
          categoryPageShouldNoindex(category, counts.get(slug) ?? 0),
          false,
          link.href,
        );
      }
    }
  });

  it("never points category neighborhood hubs at unknown paths", () => {
    for (const category of activeServiceCategories(publicVendors)) {
      for (const link of categoryNeighborhoodHubLinks(category)) {
        assert.ok(link.href.startsWith("/neighborhoods/"));
        const slug = link.href.replace("/neighborhoods/", "");
        assert.ok(listNeighborhoods().some((hub) => hub.slug === slug));
        assert.match(link.label, /\S/);
      }
    }
  });

  it("gives every sitemap URL at least one inbound internal link from another indexable page", () => {
    const missing: string[] = sitemapPathsMissingInbound(publicVendors);
    assert.equal(
      missing.length,
      0,
      `orphan sitemap paths: ${missing.join(", ")}`,
    );

    for (const path of [
      "/guides/mold-inspection-remediation-cost",
      "/guides/hurricane-shutters-cost",
      "/guides/plumber-cost-naples-florida",
      "/neighborhoods",
      "/neighborhoods/golden-gate-estates",
      "/neighborhoods/marco-island",
      "/cheat-sheet",
      "/price-index",
      "/terms",
      "/privacy",
      "/faq",
      "/services/southern-electric-llc",
      "/services/puroclean-of-naples",
      "/services/antimidators",
      "/services/terra-garden-solutions",
    ]) {
      assert.equal(
        missing.includes(path),
        false,
        `${path} must have inbound links`,
      );
    }
  });
});

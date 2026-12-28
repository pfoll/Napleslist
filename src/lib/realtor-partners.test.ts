import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import { buildSitemapEntries } from "./seo";
import {
  DEFAULT_REALTOR_FEATURED_CATEGORY_SLUGS,
  REALTOR_FIRST_90_DAY_CATEGORIES,
  getRealtorPartner,
  getRealtorShortList,
  listIndexableRealtorPartners,
  listRealtorPartners,
  realtorPartnerContainsEmDash,
  realtorShortListContainsEmDash,
} from "./realtor-partners";
import { sanitizePublicVendor } from "./vendor-sanitize";

const publicVendors = seedVendors.map(sanitizePublicVendor);

describe("realtor partner registry", () => {
  it("returns the demo partner with sample preview identity", () => {
    const partner = getRealtorPartner("demo");
    assert.ok(partner);
    assert.equal(partner.isDemo, true);
    assert.equal(partner.agentName, "Sample Naples Luxury Agent");
    assert.equal(partner.brokerage, "Naples Coastal Realty");
    assert.equal(partner.slug, "demo");
    assert.deepEqual(
      partner.featuredCategorySlugs,
      DEFAULT_REALTOR_FEATURED_CATEGORY_SLUGS,
    );
    assert.equal(realtorPartnerContainsEmDash(partner), false);
  });

  it("returns null for unknown partner slugs", () => {
    assert.equal(getRealtorPartner("nonexistent-slug"), null);
    assert.equal(getRealtorPartner(""), null);
    assert.equal(getRealtorPartner("  "), null);
  });

  it("lists partners and keeps demo out of the indexable set", () => {
    const all = listRealtorPartners();
    assert.ok(all.some((partner) => partner.slug === "demo"));
    assert.equal(
      listIndexableRealtorPartners().some((partner) => partner.isDemo),
      false,
    );
  });
});

describe("realtor first-90-day short list", () => {
  it("pulls live directory listings for the six core categories without inventing vendors", () => {
    const partner = getRealtorPartner("demo");
    assert.ok(partner);
    const shortList = getRealtorShortList(partner, publicVendors);

    assert.equal(shortList.length, 6);
    assert.deepEqual(
      shortList.map((section) => section.slug),
      REALTOR_FIRST_90_DAY_CATEGORIES.map((entry) => entry.slug),
    );

    const bySlug = Object.fromEntries(
      shortList.map((section) => [section.slug, section]),
    );

    assert.ok(bySlug["air-duct-dryer-vent-cleaning"].listings.length >= 1);
    assert.ok(bySlug.plumbing.listings.length >= 1);
    assert.ok(bySlug.hvac.listings.length >= 1);
    assert.ok(bySlug["impact-windows-doors"].listings.length >= 1);
    assert.ok(bySlug.pool.listings.length >= 1);

    const homeWatch = bySlug["home-watch"];
    assert.equal(homeWatch.isOpenSlot, true);
    assert.equal(homeWatch.listings.length, 0);
    assert.equal(homeWatch.categoryHref, "/services/category/home-watch");
    assert.equal(homeWatch.costGuideHref, "/guides/home-watch-cost");

    for (const section of shortList) {
      assert.ok(section.listings.length <= 3);
      for (const listing of section.listings) {
        assert.ok(listing.slug);
        assert.ok(listing.displayName);
        assert.equal(listing.profileHref, `/services/${listing.slug}`);
        if (listing.license) {
          const source = publicVendors.find((vendor) => vendor.slug === listing.slug);
          assert.ok(source);
          assert.equal(listing.license, source.license);
          assert.match(
            listing.license,
            /\b(?:CAC|CFC|CMC|CGC|CBC|CRC|CPC|CCC|SCC|RP)\s*#?\s*[A-Z]?\d{5,}\b/i,
          );
        }
      }
    }

    assert.equal(realtorShortListContainsEmDash(shortList), false);

    const blob = JSON.stringify(shortList);
    assert.equal(blob.includes("—"), false);
    assert.equal(/restaurant|dining|brunch|bistro/i.test(blob), false);
  });

  it("preserves recorded FL license numbers from public directory data", () => {
    const partner = getRealtorPartner("demo");
    assert.ok(partner);
    const shortList = getRealtorShortList(partner, publicVendors);
    const licensed = shortList.flatMap((section) =>
      section.listings.filter((listing) => listing.license),
    );
    assert.ok(licensed.length >= 1);

    for (const listing of licensed) {
      const source = publicVendors.find((vendor) => vendor.slug === listing.slug);
      assert.ok(source?.license);
      assert.equal(listing.license, source.license);
    }
  });
});

describe("realtor concierge metadata and sitemap invariants", () => {
  it("keeps /with/demo out of the sitemap allowlist", async () => {
    const entries = buildSitemapEntries(publicVendors);
    const urls = entries.map((entry) => entry.url);
    assert.equal(
      urls.some((url) => url.includes("/with/demo")),
      false,
    );
    assert.equal(
      urls.some((url) => /\/with\//.test(url)),
      false,
    );
  });

  it("sets noindex nofollow for the demo partner page metadata", async () => {
    const pageSource = readFileSync(
      new URL("../app/with/[slug]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(pageSource.includes("partner.isDemo"), true);
    assert.equal(
      pageSource.includes("robots: { index: false, follow: false }"),
      true,
    );
    assert.equal(pageSource.includes("Sample Preview"), true);
    assert.equal(pageSource.includes("—"), false);
    assert.equal(pageSource.includes("notFound()"), true);
  });

  it("wires PostHog realtor concierge events and the live newsletter endpoint", () => {
    const tracker = readFileSync(
      new URL("../components/site/RealtorConciergeTracker.tsx", import.meta.url),
      "utf8",
    );
    const form = readFileSync(
      new URL("../components/site/ConciergeNewsletterForm.tsx", import.meta.url),
      "utf8",
    );
    const client = readFileSync(
      new URL("./posthog-client.ts", import.meta.url),
      "utf8",
    );

    assert.equal(tracker.includes("realtor_concierge_view"), false);
    assert.equal(tracker.includes("captureRealtorConciergeView"), true);
    assert.equal(form.includes("/api/newsletter"), true);
    assert.equal(form.includes("captureRealtorConciergeSignup"), true);
    assert.equal(client.includes('"realtor_concierge_view"'), true);
    assert.equal(client.includes('"realtor_concierge_signup"'), true);
    assert.equal(client.includes("/admin"), true);
  });
});

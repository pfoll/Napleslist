import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import sitemap from "../app/sitemap";
import { vendorsInCategory } from "./category-slug";
import {
  getHomeownerGuide,
  listHomeownerGuides,
} from "./guides";
import { neighborhoodWordOverlap } from "./neighborhood-overlap";
import { neighborhoodCopyText, listNeighborhoods } from "../data/neighborhoods";
import {
  FOR_VENDORS_FAQS,
  buildBreadcrumbJsonLd,
  buildSitemapEntries,
  categoryFaqJsonLd,
  forVendorsServiceJsonLd,
  guideArticleJsonLd,
  guidesHubJsonLd,
} from "./seo";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

describe("phase 7 guides, schema, sitemap, and water damage", () => {
  it("publishes guides with unique FAQs, category links, and zero em dashes", () => {
    const guides = listHomeownerGuides();
    assert.ok(guides.length >= 9);
    const slugs = new Set(guides.map((guide) => guide.slug));
    assert.equal(slugs.has("naples-hurricane-season-prep-checklist"), true);
    assert.equal(slugs.has("snowbird-house-closing-checklist"), true);
    assert.equal(slugs.has("water-damage-restoration-cost"), true);
    for (const guide of guides) {
      assert.ok(guide.faqs.length >= 3, guide.slug);
      assert.ok(guide.categorySlugs.length >= 1, guide.slug);
      assert.ok(guide.neighborhoodSlugs.length >= 1, guide.slug);
      assertNoEmDash(guide.slug, JSON.stringify(guide));
      const questions = new Set<string>();
      for (const faq of guide.faqs) {
        assert.equal(questions.has(faq.question), false, faq.question);
        questions.add(faq.question);
      }
      const article = guideArticleJsonLd(guide);
      const faqLd = categoryFaqJsonLd(guide.faqs);
      const crumbs = buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Guides", path: "/guides" },
        { name: guide.title, path: `/guides/${guide.slug}` },
      ]);
      assert.equal(article["@type"], "Article");
      assert.equal(article.headline, guide.title);
      assert.equal(article.author.name, "Naples List");
      assert.equal(article.publisher.name, "Naples List");
      assert.equal(article.mainEntityOfPage, `https://napleslist.com/guides/${guide.slug}`);
      assert.equal(faqLd["@type"], "FAQPage");
      assert.equal(faqLd.mainEntity.length, guide.faqs.length);
      assert.equal(crumbs["@type"], "BreadcrumbList");
      assert.equal(crumbs.itemListElement[0]?.position, 1);
      assert.equal(crumbs.itemListElement[2]?.item, `https://napleslist.com/guides/${guide.slug}`);
      assertNoEmDash(`${guide.slug}-schema`, JSON.stringify({ article, faqLd, crumbs }));
    }
    const hub = guidesHubJsonLd(guides);
    const hubCrumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Guides", path: "/guides" },
    ]);
    assert.equal(hub["@type"], "CollectionPage");
    assert.equal(hubCrumbs.itemListElement[1]?.item, "https://napleslist.com/guides");
    assertNoEmDash("hub", JSON.stringify({ hub, hubCrumbs }));
  });

  it("lists water damage vendors on the dedicated category", () => {
    const vendors = vendorsInCategory(seedVendors, "Water Damage Restoration");
    const names = vendors.map((vendor) => vendor.displayName);
    for (const name of [
      "DryZone Inc",
      "Water Damage Naples",
      "SoakNoMore Water Damage Repair Naples",
      "PuroClean of Naples",
      "911 Restoration of Naples",
    ]) {
      assert.equal(names.includes(name), true, name);
    }
  });

  it("builds for-vendors Service, OfferCatalog, and FAQ schema from visible copy", () => {
    const service = forVendorsServiceJsonLd();
    const faq = categoryFaqJsonLd([...FOR_VENDORS_FAQS]);
    assert.equal(service["@type"], "Service");
    assert.equal(service.hasOfferCatalog["@type"], "OfferCatalog");
    const offers = service.hasOfferCatalog.itemListElement;
    assert.ok(offers.some((offer) => offer.name === "Founding Preferred" && offer.price === "99"));
    assert.ok(offers.some((offer) => offer.price === "149"));
    assert.ok(offers.some((offer) => offer.price === "349"));
    assert.ok(offers.some((offer) => offer.price === "399"));
    assert.ok(offers.some((offer) => offer.price === "750"));
    assert.equal(faq["@type"], "FAQPage");
    assert.equal(faq.mainEntity.length, FOR_VENDORS_FAQS.length);
    const page = readFileSync(new URL("../app/for-vendors/page.tsx", import.meta.url), "utf8");
    for (const item of FOR_VENDORS_FAQS) {
      assert.equal(page.includes("FOR_VENDORS_FAQS"), true);
      assertNoEmDash(item.question, `${item.question} ${item.answer}`);
    }
    assertNoEmDash("for-vendors-schema", JSON.stringify({ service, faq }));
    assert.equal(page.includes("—"), false);
  });

  it("builds BreadcrumbList JSON-LD with absolute napleslist.com URLs", () => {
    const crumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Services", path: "/services" },
      { name: "HVAC", path: "/services/category/hvac" },
      { name: "Conditioned Air", path: "/services/conditioned-air" },
    ]);
    assert.equal(crumbs["@context"], "https://schema.org");
    assert.equal(crumbs["@type"], "BreadcrumbList");
    crumbs.itemListElement.forEach((item, index) => {
      assert.equal(item.position, index + 1);
      assert.equal(item.item.startsWith("https://napleslist.com"), true);
    });
    const pages = [
      "../app/services/category/[categorySlug]/page.tsx",
      "../app/services/[slug]/page.tsx",
      "../app/neighborhoods/[slug]/page.tsx",
      "../app/guides/page.tsx",
      "../app/guides/[slug]/page.tsx",
    ];
    for (const relative of pages) {
      const source = readFileSync(new URL(relative, import.meta.url), "utf8");
      assert.equal(source.includes("buildBreadcrumbJsonLd"), true, relative);
      assert.equal(source.includes("—"), false, relative);
    }
  });

  it("includes guides and water damage restoration in the sitemap", async () => {
    const built = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    const live = (await sitemap()).map((entry) => entry.url);
    const required = [
      "https://napleslist.com/guides",
      "https://napleslist.com/services/category/water-damage-restoration",
      ...listHomeownerGuides().map((guide) => `https://napleslist.com/guides/${guide.slug}`),
    ];
    for (const url of required) {
      assert.ok(built.includes(url), url);
      assert.ok(live.includes(url), url);
    }
  });

  it("keeps neighborhood copy overlap under 35 percent", () => {
    const hubs = listNeighborhoods();
    for (let i = 0; i < hubs.length; i += 1) {
      for (let j = i + 1; j < hubs.length; j += 1) {
        const overlap = neighborhoodWordOverlap(
          neighborhoodCopyText(hubs[i]!),
          neighborhoodCopyText(hubs[j]!),
        );
        assert.ok(overlap < 0.35, `${hubs[i]!.slug} vs ${hubs[j]!.slug}`);
      }
    }
  });

  it("loads the hurricane and snowbird guides by slug", () => {
    assert.ok(getHomeownerGuide("naples-hurricane-season-prep-checklist"));
    assert.ok(getHomeownerGuide("snowbird-house-closing-checklist"));
  });
});

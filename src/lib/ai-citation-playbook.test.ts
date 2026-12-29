import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import sitemap from "../app/sitemap";
import { getCategoryGuide } from "../data/category-guides";
import { seedVendors } from "../data/vendors";
import { getHomeownerGuide, listHomeownerGuides } from "./guides";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import {
  buildBreadcrumbJsonLd,
  buildSitemapEntries,
  categoryFaqJsonLd,
  guideArticleJsonLd,
  guidePageTitle,
  localBusinessJsonLd,
  metaCharCount,
} from "./seo";
import { listPublicVendors } from "./store";
import { hasRealFlLicense } from "./vendor-sanitize";

const PLUMBER_SLUG = "plumber-cost-naples-florida";

const HOMEPAGE_DISCOVERY_HREFS = [
  "/services/category/home-watch",
  "/guides/home-watch-cost",
  "/guides/impact-window-rebates-naples-florida",
  "/guides/5000-ac-rule-naples-florida",
  "/guides/plumber-cost-naples-florida",
] as const;

function parseRangeFloor(range: string): number {
  const match = range.match(/\$?\s*([\d,]+)/);
  assert.ok(match, range);
  return Number(match![1]!.replace(/,/g, ""));
}

describe("AI citation playbook upgrades and plumber cost guide", () => {
  it("publishes 19 homeowner guides including plumber cost", () => {
    const guides = listHomeownerGuides();
    assert.equal(guides.length, 19);
    const plumber = getHomeownerGuide(PLUMBER_SLUG);
    assert.ok(plumber);
    assert.equal(plumber?.categorySlugs.includes("plumbing"), true);
    assert.equal(plumber?.relatedGuideSlugs?.includes("plumbing-water-heater-cost"), true);
    assert.equal(JSON.stringify(plumber).includes("—"), false);
    assert.equal(JSON.stringify(plumber).includes("Pre-Launch Draft"), false);
    assert.equal(JSON.stringify(plumber).includes("SEO and Archive Metadata"), false);
  });

  it("keeps plumber guide SEO title <= 60 and description <= 155 with primary keywords", () => {
    const guide = getHomeownerGuide(PLUMBER_SLUG)!;
    const title = guidePageTitle(guide);
    assert.equal(title, "Naples Plumber Cost and License Checks | Naples List");
    assert.equal(metaCharCount(title) <= 60, true);
    assert.equal(metaCharCount(guide.description) <= 155, true);
    assert.equal(metaCharCount(guide.description) >= 70, true);
    const titleLower = title.toLowerCase();
    assert.equal(titleLower.includes("naples"), true);
    assert.equal(titleLower.includes("plumber cost"), true);
    assert.equal(titleLower.includes("license"), true);
    assert.equal(guide.description.toLowerCase().includes("naples"), true);
    assert.equal(guide.description.toLowerCase().includes("plumber"), true);
    assert.equal(guide.description.toLowerCase().includes("florida"), true);
  });

  it("builds Article, FAQPage, and BreadcrumbList JSON-LD matching visible FAQ text", () => {
    const guide = getHomeownerGuide(PLUMBER_SLUG)!;
    assert.ok((guide.quickAnswer ?? "").split(/\s+/).filter(Boolean).length >= 40);
    assert.ok((guide.priceTable?.length ?? 0) >= 8);
    assert.ok(guide.faqs.length >= 8);

    const article = guideArticleJsonLd(guide);
    const faqLd = categoryFaqJsonLd(guide.faqs);
    const crumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Guides", path: "/guides" },
      { name: guide.title, path: `/guides/${guide.slug}` },
    ]);

    assert.equal(article["@type"], "Article");
    assert.equal(article.headline, guide.title);
    assert.equal(article.mainEntityOfPage, `https://napleslist.com/guides/${guide.slug}`);
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal(faqLd.mainEntity.length, guide.faqs.length);
    for (let index = 0; index < guide.faqs.length; index += 1) {
      assert.equal(faqLd.mainEntity[index]?.name, guide.faqs[index]?.question);
      assert.equal(
        faqLd.mainEntity[index]?.acceptedAnswer?.text,
        guide.faqs[index]?.answer,
      );
    }
    assert.equal(crumbs["@type"], "BreadcrumbList");
    assert.equal(
      crumbs.itemListElement[2]?.item,
      `https://napleslist.com/guides/${guide.slug}`,
    );
  });

  it("keeps air duct package pricing at or above the single-system duct cleaning floor", () => {
    const guide = getHomeownerGuide("air-duct-dryer-vent-cleaning-cost")!;
    const category = getCategoryGuide("air-duct-dryer-vent-cleaning")!;
    for (const ranges of [guide.ranges!, category.ranges]) {
      const single = ranges.find((row) =>
        /whole-home air duct cleaning, one system/i.test(row.label),
      );
      const dryer = ranges.find((row) => /standalone dryer vent cleaning/i.test(row.label));
      const pack = ranges.find((row) => /duct and dryer vent package/i.test(row.label));
      assert.ok(single);
      assert.ok(dryer);
      assert.ok(pack);
      assert.equal(parseRangeFloor(pack!.range) >= parseRangeFloor(single!.range), true);
      assert.equal(pack!.range.includes("$150 to $450"), false);
      assert.equal(pack!.range, "$350 to $750");
    }
  });

  it("adds Quick answers to llms.txt and lists all 19 guides in llms-full.txt", async () => {
    const vendors = await listPublicVendors();
    const short = buildLlmsTxt(vendors);
    const full = buildLlmsFullTxt(vendors);
    const guides = listHomeownerGuides();

    assert.equal(short.includes("## Quick answers"), true);
    assert.equal(short.includes("### How much does home watch cost in Naples?"), true);
    assert.equal(short.includes("### How much does air duct cleaning cost in Naples?"), true);
    assert.equal(short.includes("### How much does a plumber cost in Naples?"), true);
    assert.equal(short.includes("### Can I get a rebate for impact windows in Florida?"), true);
    assert.equal(short.includes("### What is the $5000 AC rule?"), true);
    assert.equal(
      short.includes(`Source: https://napleslist.com/guides/${PLUMBER_SLUG}`),
      true,
    );

    assert.equal(full.includes("## Homeowner guides"), true);
    const guideUrlCount = (full.match(/\/guides\//g) ?? []).length;
    assert.equal(guideUrlCount >= guides.length, true);
    for (const guide of guides) {
      const url = `https://napleslist.com/guides/${guide.slug}`;
      assert.equal(short.includes(url), true, `llms.txt ${guide.slug}`);
      assert.equal(full.includes(url), true, `llms-full.txt ${guide.slug}`);
    }
    assert.equal(short.includes("—"), false);
    assert.equal(full.includes("—"), false);
  });

  it("renders recorded FL license numbers on category cards and LocalBusiness JSON-LD", () => {
    const card = readFileSync(
      new URL("../components/site/VendorCard.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(card.includes("FL License {vendor.license.trim()}"), true);
    assert.equal(card.includes(">FL License</span>"), false);

    const coastal = seedVendors.find(
      (vendor) => vendor.slug === "coastal-plumbing-mechanical-corporation",
    )!;
    assert.equal(hasRealFlLicense(coastal), true);
    const withLicense = localBusinessJsonLd(coastal);
    assert.deepEqual(withLicense.identifier, {
      "@type": "PropertyValue",
      propertyID: "Florida DBPR license",
      value: coastal.license,
    });
    assert.equal(
      (withLicense.hasCredential as { identifier?: string })?.identifier,
      coastal.license,
    );
    assert.equal(
      (withLicense.hasCredential as { name?: string })?.name,
      "Florida Certified Plumbing Contractor",
    );

    const without = seedVendors.find((vendor) => vendor.slug === "aztec-plumbing-drains")!;
    assert.equal(hasRealFlLicense(without), false);
    const bare = localBusinessJsonLd(without);
    assert.equal("identifier" in bare, false);
    assert.equal("hasCredential" in bare, false);
  });

  it("links priority discovery URLs from the homepage HTML", () => {
    const homepage = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    for (const href of HOMEPAGE_DISCOVERY_HREFS) {
      assert.equal(homepage.includes(`href: "${href}"`) || homepage.includes(`"${href}"`), true, href);
    }
  });

  it("includes the plumber guide in the sitemap with a stable lastmod", async () => {
    const url = `https://napleslist.com/guides/${PLUMBER_SLUG}`;
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.equal(urls.includes(url), true);
    const live = await sitemap();
    const entry = live.find((item) => item.url === url);
    assert.ok(entry);
    assert.match(String(entry?.lastModified ?? ""), /^\d{4}-\d{2}-\d{2}/);
  });
});

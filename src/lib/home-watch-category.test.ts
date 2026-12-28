import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import sitemap from "../app/sitemap";
import { getCategoryGuide } from "../data/category-guides";
import { seedVendors } from "../data/vendors";
import {
  activeServiceCategories,
  categoryToSlug,
  slugToCategory,
  vendorsInCategory,
} from "./category-slug";
import { getHomeownerGuide } from "./guides";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import {
  buildBreadcrumbJsonLd,
  buildSitemapEntries,
  categoryFaqJsonLd,
  categoryItemListJsonLd,
  categoryPageDescription,
  categoryPageTitle,
  metaCharCount,
  servicesCollectionJsonLd,
} from "./seo";
import { listPublicVendors } from "./store";
import { HOME_WATCH_CATEGORY } from "./types";

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, `${label} em dash`);
  assert.equal(value.includes("&mdash;"), false, `${label} mdash entity`);
}

describe("home watch category route", () => {
  it("registers Home Watch with homeowner-first metadata lengths", () => {
    const categories = activeServiceCategories(seedVendors);
    assert.equal(slugToCategory("home-watch", categories), HOME_WATCH_CATEGORY);
    assert.equal(categoryToSlug(HOME_WATCH_CATEGORY), "home-watch");

    const title = categoryPageTitle(HOME_WATCH_CATEGORY);
    const description = categoryPageDescription(HOME_WATCH_CATEGORY);
    assert.equal(title, "Naples Home Watch Services | Naples List");
    assert.equal(metaCharCount(title) <= 60, true, title);
    assert.equal(metaCharCount(description) <= 160, true, description);
    assert.equal(metaCharCount(description) >= 70, true, description);
    assertNoEmDash("title", title);
    assertNoEmDash("description", description);
  });

  it("maps only real Home Watch catalog vendors and invents none", async () => {
    const vendors = await listPublicVendors();
    const members = vendorsInCategory(vendors, HOME_WATCH_CATEGORY);
    for (const vendor of members) {
      const haystack = [
        vendor.category,
        vendor.displayName,
        vendor.name,
        vendor.blurb,
        ...(vendor.services ?? []),
      ]
        .join(" ")
        .toLowerCase();
      assert.equal(
        vendor.category === HOME_WATCH_CATEGORY || /\bhome[\s-]?watch\b/.test(haystack),
        true,
        vendor.slug,
      );
      if (!vendor.claimed) {
        assert.equal(vendor.preferred, false, vendor.slug);
      }
    }
    assert.equal(
      members.length,
      vendors.filter(
        (vendor) =>
          vendor.category === HOME_WATCH_CATEGORY ||
          /\bhome[\s-]?watch\b/.test(
            [vendor.category, vendor.displayName, vendor.name, vendor.blurb, ...(vendor.services ?? [])]
              .join(" ")
              .toLowerCase(),
          ),
      ).length,
    );
  });

  it("cross-links the category hub and the home watch cost guide", () => {
    const page = readFileSync(
      new URL("../app/services/category/[categorySlug]/page.tsx", import.meta.url),
      "utf8",
    );
    const hub = readFileSync(
      new URL("../components/site/HomeWatchCategoryHub.tsx", import.meta.url),
      "utf8",
    );
    const guidePage = readFileSync(
      new URL("../app/guides/[slug]/page.tsx", import.meta.url),
      "utf8",
    );
    const guide = getHomeownerGuide("home-watch-cost");
    assert.ok(guide);
    assert.equal(guide?.categorySlugs.includes("home-watch"), true);
    assert.equal(page.includes("HomeWatchCategoryHub"), true);
    assert.equal(page.includes("/guides/home-watch-cost"), true);
    assert.equal(hub.includes("/guides/home-watch-cost"), true);
    assert.equal(hub.includes("/for-vendors"), true);
    assert.equal(guidePage.includes("/services/category/${categorySlug}"), true);
    assertNoEmDash("category page", page);
    assertNoEmDash("home watch hub", hub);
  });

  it("publishes Collection-ready ItemList, FAQPage, and BreadcrumbList JSON-LD", () => {
    const guide = getCategoryGuide("home-watch");
    assert.ok(guide);
    assert.equal(guide?.category, HOME_WATCH_CATEGORY);
    assert.ok((guide?.faqs.length ?? 0) >= 3);
    const itemList = categoryItemListJsonLd(HOME_WATCH_CATEGORY, []);
    const faqLd = categoryFaqJsonLd(guide!.faqs);
    const crumbs = buildBreadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Services", path: "/services" },
      { name: HOME_WATCH_CATEGORY, path: "/services/category/home-watch" },
    ]);
    assert.equal(itemList["@type"], "ItemList");
    assert.equal(itemList.numberOfItems, 0);
    assert.equal(faqLd["@type"], "FAQPage");
    assert.equal(faqLd.mainEntity.length, guide!.faqs.length);
    assert.equal(crumbs["@type"], "BreadcrumbList");
    assert.equal(
      crumbs.itemListElement[2]?.item,
      "https://napleslist.com/services/category/home-watch",
    );
    const blob = JSON.stringify({ itemList, faqLd, crumbs, guide });
    assertNoEmDash("home watch schema", blob);
    assert.equal(/\b(dining|restaurant|dinner|lunch)\b/i.test(blob), false);
  });

  it("lists /services/category/home-watch in sitemap, llms.txt, and llms-full.txt", async () => {
    const vendors = await listPublicVendors();
    const sitemapUrls = buildSitemapEntries(vendors).map((entry) => entry.url);
    const liveSitemap = (await sitemap()).map((entry) => entry.url);
    const llms = buildLlmsTxt(vendors);
    const llmsFull = buildLlmsFullTxt(vendors);
    const servicesLd = servicesCollectionJsonLd(
      activeServiceCategories(vendors),
      vendors,
    );
    const categoryUrl = "https://napleslist.com/services/category/home-watch";

    assert.equal(sitemapUrls.includes(categoryUrl), true);
    assert.equal(liveSitemap.includes(categoryUrl), true);
    assert.equal(llms.includes(categoryUrl), true);
    assert.equal(llmsFull.includes(`Canonical category: ${categoryUrl}`), true);
    assert.equal(
      llmsFull.includes("No public vetted pros are listed in this category yet.") ||
        vendorsInCategory(vendors, HOME_WATCH_CATEGORY).length > 0,
      true,
    );
    assert.equal(
      servicesLd.mainEntity.itemListElement.some((item) => item.url === categoryUrl),
      true,
    );
    assertNoEmDash("llms", llms);
    assertNoEmDash("llms-full", llmsFull);
  });
});

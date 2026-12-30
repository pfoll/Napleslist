import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PRICE_INDEX_AREA_PAGE_MIN_N,
  PRICE_INDEX_AREA_PAGES,
} from "@/data/price-index-area-pages-v1";
import {
  buildAreaPageFaqs,
  buildAreaPageIntro,
  introOverlapRatio,
  listPriceIndexAreaPages,
} from "@/lib/price-index-area-pages";
import { buildSitemapEntries } from "@/lib/seo";
import { sitemapPathsMissingInbound } from "@/lib/sitemap-inbound-links";
import { seedVendors } from "@/data/vendors";

describe("Naples Home Price Index area pages", () => {
  it("publishes a proportionate set of thick area pages", () => {
    const pages = listPriceIndexAreaPages();
    assert.ok(pages.length >= 30 && pages.length <= 40, `page count ${pages.length}`);
    assert.equal(pages.length, PRICE_INDEX_AREA_PAGES.length);
    for (const page of pages) {
      assert.ok(page.n >= PRICE_INDEX_AREA_PAGE_MIN_N, page.path);
      assert.notEqual(page.areaGroup, "Unassigned");
      assert.equal(page.path, `/price-index/${page.areaSlug}/${page.jobSlug}`);
      assert.equal(typeof page.median, "number");
      assert.equal(typeof page.p25, "number");
      assert.equal(typeof page.p75, "number");
      assert.ok(page.median > 0);
      assert.ok(!page.path.includes("solar"));
      assert.ok(!page.path.includes("screen"));
      assert.ok(!page.path.includes("garage-door"));
    }
  });

  it("builds unique intros that stay under 60% word overlap", () => {
    const pages = listPriceIndexAreaPages();
    const intros = pages.map((page) => ({
      path: page.path,
      intro: buildAreaPageIntro(page),
    }));
    const unique = new Set(intros.map((row) => row.intro));
    assert.equal(unique.size, intros.length, "intros must be unique");

    for (let i = 0; i < intros.length; i += 1) {
      for (let j = i + 1; j < intros.length; j += 1) {
        const ratio = introOverlapRatio(intros[i]!.intro, intros[j]!.intro);
        assert.ok(
          ratio <= 0.6,
          `${intros[i]!.path} vs ${intros[j]!.path} overlap ${ratio.toFixed(3)}`,
        );
      }
      assert.equal(intros[i]!.intro.includes("—"), false);
      assert.equal(intros[i]!.intro.toLowerCase().includes("average cost"), false);
      assert.equal(intros[i]!.intro.toLowerCase().includes("vetted"), false);
    }
  });

  it("builds a three-question FAQ from page numbers", () => {
    for (const page of listPriceIndexAreaPages()) {
      const faqs = buildAreaPageFaqs(page);
      assert.equal(faqs.length, 3);
      for (const faq of faqs) {
        assert.ok(faq.question.length > 10);
        assert.ok(faq.answer.includes(page.areaLabel) || faq.answer.includes("prior"));
        assert.equal(faq.answer.includes("—"), false);
        assert.equal(faq.answer.toLowerCase().includes("average cost"), false);
      }
    }
  });

  it("includes every area page in the sitemap and inbound graph", () => {
    const urls = new Set(buildSitemapEntries(seedVendors).map((entry) => entry.url));
    const missing = sitemapPathsMissingInbound(seedVendors);
    for (const page of listPriceIndexAreaPages()) {
      assert.ok(urls.has(`https://napleslist.com${page.path}`), page.path);
      assert.equal(missing.includes(page.path), false, `orphan ${page.path}`);
    }
    assert.ok(urls.has("https://napleslist.com/services/category/roofing"));
    assert.equal(missing.includes("/services/category/roofing"), false);
    for (const page of listPriceIndexAreaPages().filter((row) => row.jobSlug === "roof-replacement")) {
      assert.equal(page.categoryHref, "/services/category/roofing");
      assert.equal(page.categorySlug, "roofing");
    }
  });

  it("lists Roofing as a founding-seat trade on the scarcity grid", async () => {
    const { scarcityCategories } = await import("@/lib/scarcity");
    const { FEATURED_VENDOR_CATEGORIES, ROOFING_CATEGORY } = await import("@/lib/types");
    assert.equal(FEATURED_VENDOR_CATEGORIES.includes(ROOFING_CATEGORY), true);
    const categories = scarcityCategories(seedVendors);
    assert.equal(categories.includes(ROOFING_CATEGORY), true);
    // Seed directory historically listed 20 founding trades; Roofing makes 21.
    assert.equal(categories.length, 21);
  });

  it("keeps area page data free of record-level identifiers", () => {
    const blob = JSON.stringify(PRICE_INDEX_AREA_PAGES);
    for (const bad of ["PRAR20", "Onyx", "gmail", "Elevate", "Briarwood"]) {
      assert.equal(blob.includes(bad), false, bad);
    }
  });
});

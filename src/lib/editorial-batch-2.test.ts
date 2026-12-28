import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sitemap from "../app/sitemap";
import { newsletterIssues } from "../data/newsletter";
import { seedVendors } from "../data/vendors";
import { getHomeownerGuide, listHomeownerGuides } from "./guides";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import {
  buildBreadcrumbJsonLd,
  buildSitemapEntries,
  categoryFaqJsonLd,
  guideArticleJsonLd,
  guidePageTitle,
  metaCharCount,
  newsletterArticleJsonLd,
} from "./seo";
import { listPublicVendors } from "./store";

const NEW_GUIDE_SLUGS = [
  "impact-window-rebates-naples-florida",
  "5000-ac-rule-naples-florida",
] as const;

describe("editorial batch 2 web archive publish", () => {
  it("publishes homeowner guides including the two batch-2 slugs", () => {
    const guides = listHomeownerGuides();
    assert.equal(guides.length >= 18, true);
    for (const slug of NEW_GUIDE_SLUGS) {
      assert.ok(getHomeownerGuide(slug), slug);
    }
  });

  it("keeps new guide SEO titles <= 60 and descriptions <= 155 with primary keywords", () => {
    const impact = getHomeownerGuide("impact-window-rebates-naples-florida")!;
    const ac = getHomeownerGuide("5000-ac-rule-naples-florida")!;

    assert.equal(guidePageTitle(impact), "Impact Windows Rebates Naples Florida | Naples List");
    assert.equal(guidePageTitle(ac), "$5,000 AC Rule Naples Florida | Naples List");
    assert.equal(metaCharCount(guidePageTitle(impact)) <= 60, true);
    assert.equal(metaCharCount(guidePageTitle(ac)) <= 60, true);
    assert.equal(metaCharCount(impact.description) <= 155, true);
    assert.equal(metaCharCount(ac.description) <= 155, true);
    assert.equal(metaCharCount(impact.description) >= 70, true);
    assert.equal(metaCharCount(ac.description) >= 70, true);

    const impactTitle = guidePageTitle(impact).toLowerCase();
    assert.equal(impactTitle.includes("impact windows"), true);
    assert.equal(impactTitle.includes("rebates"), true);
    assert.equal(impactTitle.includes("naples"), true);
    assert.equal(impactTitle.includes("florida"), true);

    const acTitle = guidePageTitle(ac).toLowerCase();
    assert.equal(acTitle.includes("$5,000 ac rule") || acTitle.includes("$5,000"), true);
    assert.equal(acTitle.includes("naples"), true);
    assert.equal(acTitle.includes("florida"), true);
  });

  it("builds Article, FAQPage, and BreadcrumbList JSON-LD that match visible FAQ text", () => {
    for (const slug of NEW_GUIDE_SLUGS) {
      const guide = getHomeownerGuide(slug)!;
      assert.ok(guide.faqs.length >= 3, slug);
      assert.equal(JSON.stringify(guide).includes("—"), false, slug);
      assert.equal(JSON.stringify(guide).includes("Pre-Launch Draft"), false, slug);
      assert.equal(JSON.stringify(guide).includes("SEO & Archive Metadata"), false, slug);
      assert.equal(JSON.stringify(guide).includes("SEO and Archive Metadata"), false, slug);

      const article = guideArticleJsonLd(guide);
      const faqLd = categoryFaqJsonLd(guide.faqs);
      const crumbs = buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Guides", path: "/guides" },
        { name: guide.title, path: `/guides/${guide.slug}` },
      ]);

      assert.equal(article["@type"], "Article");
      assert.equal(article.headline, guide.title);
      assert.equal(article.datePublished, "2026-12-28");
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
      assert.equal(JSON.stringify({ article, faqLd, crumbs }).includes("—"), false, slug);
    }
  });

  it("links impact rebates and AC rule guides to companion category and guide pages", () => {
    const impact = getHomeownerGuide("impact-window-rebates-naples-florida")!;
    const ac = getHomeownerGuide("5000-ac-rule-naples-florida")!;

    assert.equal(impact.categorySlugs.includes("impact-windows-doors"), true);
    assert.equal(impact.relatedGuideSlugs?.includes("impact-windows-doors-cost"), true);
    assert.equal(impact.relatedGuideSlugs?.includes("hurricane-shutters-cost"), true);

    assert.equal(ac.categorySlugs.includes("hvac"), true);
    assert.equal(ac.relatedGuideSlugs?.includes("ac-repair-hvac-service-cost"), true);
  });

  it("includes newsletter/2 and both new guides in sitemap and llms files", async () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    for (const url of [
      "https://napleslist.com/newsletter/2",
      "https://napleslist.com/guides/impact-window-rebates-naples-florida",
      "https://napleslist.com/guides/5000-ac-rule-naples-florida",
    ]) {
      assert.equal(urls.includes(url), true, url);
    }

    const live = await sitemap();
    const liveUrls = live.map((entry) => entry.url);
    for (const url of [
      "https://napleslist.com/newsletter/2",
      "https://napleslist.com/guides/impact-window-rebates-naples-florida",
      "https://napleslist.com/guides/5000-ac-rule-naples-florida",
    ]) {
      assert.equal(liveUrls.includes(url), true, url);
    }

    const vendors = await listPublicVendors();
    const short = buildLlmsTxt(vendors);
    const full = buildLlmsFullTxt(vendors);
    for (const file of [short, full]) {
      assert.equal(file.includes("(https://napleslist.com/newsletter/2)"), true);
      assert.equal(file.includes("—"), false);
    }
    assert.equal(
      short.includes("https://napleslist.com/guides/impact-window-rebates-naples-florida"),
      true,
    );
    assert.equal(
      short.includes("https://napleslist.com/guides/5000-ac-rule-naples-florida"),
      true,
    );
  });

  it("keeps newsletter issue 2 Article JSON-LD free of draft banners and em dashes", () => {
    const issue = newsletterIssues.find((item) => item.slug === "2")!;
    assert.ok(issue);
    const jsonLd = newsletterArticleJsonLd(issue);
    assert.equal(jsonLd["@type"], "Article");
    assert.equal(jsonLd.url, "https://napleslist.com/newsletter/2");
    assert.equal(jsonLd.datePublished, "2026-12-28");
    const blob = JSON.stringify(jsonLd);
    assert.equal(blob.includes("—"), false);
    assert.equal(blob.includes("(Draft)"), false);
    assert.equal(blob.includes("Pre-Launch Draft"), false);
  });
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { getCategoryPageUpgrade } from "../data/category-page-upgrades";
import { getNeighborhood } from "../data/neighborhoods";
import { seedVendors } from "../data/vendors";
import { getHomeownerGuide, listHomeownerGuides } from "./guides";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import { guideArticleJsonLd, guideHowToJsonLd, guidePageTitle } from "./seo";
import { sitemapPathsMissingInbound } from "./sitemap-inbound-links";
import { listPublicVendors } from "./store";

const NEW_SLUGS = [
  "mold-remediation-marco-island",
  "emergency-water-damage-naples-florida",
  "exterior-painting-north-naples",
  "ac-repair-golden-gate-estates",
  "hurricane-shutters-marco-island",
] as const;

describe("long-tail 10 release", () => {
  it("publishes the five new guides with release dates and place schema", () => {
    for (const slug of NEW_SLUGS) {
      const guide = getHomeownerGuide(slug);
      assert.ok(guide, slug);
      assert.equal(guide?.datePublished, "2026-12-29");
      assert.equal(guide?.dateModified, "2026-12-29");
      assert.ok(guide?.aboutPlace);
      const article = guideArticleJsonLd(guide!);
      assert.equal(article.about?.name, guide?.aboutPlace);
      assert.equal(JSON.stringify(guide).includes("PENDING"), false, slug);
      assert.equal(JSON.stringify(guide).includes("\u2014"), false, slug);
      assert.equal(JSON.stringify(guide).includes("\u2013"), false, slug);
    }
    const emergency = getHomeownerGuide("emergency-water-damage-naples-florida")!;
    assert.equal(emergency.howToSteps?.length, 6);
    assert.equal(
      guideHowToJsonLd({
        slug: emergency.slug,
        title: emergency.title,
        howToSteps: emergency.howToSteps ?? [],
      }).step.length,
      6,
    );
    for (const slug of NEW_SLUGS) {
      if (slug === "emergency-water-damage-naples-florida") continue;
      assert.equal(getHomeownerGuide(slug)?.howToSteps, undefined, slug);
    }
  });

  it("keeps live titles except the exterior painting title", () => {
    assert.equal(
      guidePageTitle(getHomeownerGuide("mold-inspection-remediation-cost")!),
      "Mold Inspection & Remediation Cost in Naples | Naples List",
    );
    assert.equal(
      guidePageTitle(getHomeownerGuide("hurricane-shutters-cost")!),
      "Hurricane Shutter Cost in Naples | Naples List",
    );
    assert.equal(
      guidePageTitle(getHomeownerGuide("impact-windows-doors-cost")!),
      "Impact Windows & Doors Cost in Naples | Naples List",
    );
    assert.equal(
      guidePageTitle(getHomeownerGuide("painting-cost")!),
      "Exterior Painting Cost in Naples, FL | Naples List",
    );
    assert.equal(
      getCategoryPageUpgrade("hurricane-shutters")?.title,
      "Hurricane Shutters Naples FL: Cost & Permits | Naples List",
    );
  });

  it("keeps the fourth impact price row, Hansen slug, and Wind-Borne Debris wording", () => {
    const impact = getHomeownerGuide("impact-windows-doors-cost")!;
    assert.equal(impact.ranges?.length, 4);
    assert.equal(impact.ranges?.[3]?.label, "Larger estate or custom openings");
    assert.equal(impact.ranges?.[3]?.range, "$40,000 to $60,000+");
    const painting = JSON.stringify(getHomeownerGuide("exterior-painting-north-naples"));
    assert.equal(painting.includes("/services/hansen-painting-hansen-painting-inc"), true);
    const shutters = getCategoryPageUpgrade("hurricane-shutters");
    const blob = JSON.stringify(shutters);
    assert.equal(blob.includes("Wind-Borne Debris Region"), true);
    assert.equal(blob.includes("How to compare hurricane shutter installers in Naples"), true);
    assert.equal(shutters?.faqs.length, 4);
  });

  it("adds the reused-page sections and FAQs", () => {
    assert.equal(
      getHomeownerGuide("mold-inspection-remediation-cost")?.sections[0]?.heading,
      "What mold remediation costs in Naples",
    );
    assert.equal(
      getHomeownerGuide("painting-cost")?.sections[0]?.heading,
      "Exterior painting cost in Naples",
    );
    assert.equal(getHomeownerGuide("mold-inspection-remediation-cost")?.faqs.length, 4);
    assert.equal(getHomeownerGuide("water-damage-restoration-cost")?.faqs.length, 4);
    assert.equal(getHomeownerGuide("painting-cost")?.faqs.length, 4);
    assert.equal(getHomeownerGuide("impact-windows-doors-cost")?.faqs.length, 4);
  });

  it("links the new guides from hubs, categories, and llms files", async () => {
    assert.equal(
      getNeighborhood("marco-island")?.relatedGuideSlugs.includes("mold-remediation-marco-island"),
      true,
    );
    assert.equal(
      getNeighborhood("marco-island")?.relatedGuideSlugs.includes("hurricane-shutters-marco-island"),
      true,
    );
    assert.equal(
      getNeighborhood("north-naples")?.relatedGuideSlugs.includes("exterior-painting-north-naples"),
      true,
    );
    assert.equal(
      getNeighborhood("golden-gate-estates")?.relatedGuideSlugs.includes("ac-repair-golden-gate-estates"),
      true,
    );
    assert.equal(
      getNeighborhood("east-naples")?.relatedGuideSlugs.includes("emergency-water-damage-naples-florida"),
      true,
    );
    const vendors = await listPublicVendors();
    const short = buildLlmsTxt(vendors);
    const full = buildLlmsFullTxt(vendors);
    for (const slug of NEW_SLUGS) {
      assert.equal(short.includes(`/guides/${slug}`), true, slug);
      assert.equal(full.includes(`/guides/${slug}`), true, slug);
    }
    assert.equal(short.includes("How much does mold remediation cost in Naples?"), true);
    assert.equal(short.includes("What should I do after emergency water damage in Naples?"), true);
    assert.equal(listHomeownerGuides().length, 24);
    const missing = sitemapPathsMissingInbound(seedVendors);
    assert.deepEqual(missing, []);
  });

  it("keeps long-tail QA on localhost unless remote use is explicit", () => {
    const script = readFileSync("scripts/longtail-10-qa.py", "utf8");
    assert.equal(script.includes('DEFAULT_BASE_URL = "http://127.0.0.1:3000"'), true);
    assert.equal(script.includes("--allow-remote"), true);
    assert.equal(script.includes("https://napleslist.com\" + path"), false);
    assert.equal(script.includes("NaplesList-QA/1.0"), true);
  });
});

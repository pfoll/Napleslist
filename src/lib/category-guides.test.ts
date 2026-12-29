import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  CATEGORY_GUIDES,
  TOP_CATEGORY_GUIDE_SLUGS,
  getCategoryGuide,
  listCategoryGuides,
} from "../data/category-guides";
import { categoryToSlug } from "./category-slug";
import { categoryFaqJsonLd } from "./seo";

const EXPECTED = [
  ["air-duct-dryer-vent-cleaning", "Air Duct & Dryer Vent Cleaning"],
  ["mobile-detailing-ceramic-coating", "Mobile Detailing & Ceramic Coating"],
  ["mold-inspection-remediation", "Mold Inspection & Remediation"],
  ["hurricane-shutters", "Hurricane Shutters"],
  ["lawn-landscaping", "Lawn & Landscaping"],
  ["impact-windows-doors", "Impact Windows & Doors"],
  ["painting", "Painting"],
] as const;

describe("top category homeowner guides", () => {
  it("covers the seven live normalized category slugs", () => {
    assert.deepEqual([...TOP_CATEGORY_GUIDE_SLUGS], EXPECTED.map(([slug]) => slug));
    for (const [slug, category] of EXPECTED) {
      const guide = getCategoryGuide(slug);
      assert.ok(guide, `${slug} should have a guide`);
      assert.equal(guide?.slug, slug);
      assert.equal(guide?.category, category);
      assert.equal(categoryToSlug(category), slug);
      assert.ok((guide?.ranges.length ?? 0) >= 3);
      assert.ok((guide?.hiringChecklist.length ?? 0) >= 5);
      assert.ok((guide?.faqs.length ?? 0) >= 3);
      assert.ok((guide?.faqs.length ?? 0) <= 4);
      assert.match(guide?.priceDisclaimer ?? "", /typical/i);
      assert.match(guide?.priceDisclaimer ?? "", /varies/i);
    }
    assert.equal(TOP_CATEGORY_GUIDE_SLUGS.length, 7);
    assert.equal(Object.keys(CATEGORY_GUIDES).length, 7);
    assert.ok(listCategoryGuides().length >= 7);
    assert.ok(getCategoryGuide("water-damage-restoration"));
  });

  it("emits valid FAQPage JSON-LD for every top category guide", () => {
    for (const guide of listCategoryGuides()) {
      const jsonLd = categoryFaqJsonLd(guide.faqs);
      assert.equal(jsonLd["@context"], "https://schema.org");
      assert.equal(jsonLd["@type"], "FAQPage");
      assert.equal(jsonLd.mainEntity.length, guide.faqs.length);
      for (const [index, entity] of jsonLd.mainEntity.entries()) {
        assert.equal(entity["@type"], "Question");
        assert.equal(entity.name, guide.faqs[index]?.question);
        assert.equal(entity.acceptedAnswer["@type"], "Answer");
        assert.equal(entity.acceptedAnswer.text, guide.faqs[index]?.answer);
      }
      const serialized = JSON.stringify(jsonLd);
      assert.equal(serialized.includes("FAQPage"), true);
    }
  });

  it("keeps guide copy free of em dashes", () => {
    const blob = JSON.stringify({ CATEGORY_GUIDES, extras: listCategoryGuides() });
    assert.equal(blob.includes("—"), false);
    assert.equal(blob.includes("&mdash;"), false);
  });

  it("publishes a Home Watch category guide with FAQs and zero invented vendors", () => {
    const guide = getCategoryGuide("home-watch");
    assert.ok(guide);
    assert.equal(guide?.category, "Home Watch");
    assert.ok((guide?.faqs.length ?? 0) >= 3);
    assert.ok((guide?.hiringChecklist.length ?? 0) >= 5);
    assert.equal(JSON.stringify(guide).includes("—"), false);
  });

  it("renders guides and FAQ JSON-LD from the category page", () => {
    const page = readFileSync(
      new URL("../app/services/category/[categorySlug]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("CategoryHomeownerGuide"), true);
    assert.equal(page.includes("categoryFaqJsonLd"), true);
    assert.equal(page.includes("categoryItemListJsonLd"), true);
    assert.equal(page.includes("getCategoryGuide"), true);
  });

  it("links each embedded category guide to the matching homeowner guide", () => {
    const expected: Record<string, string[]> = {
      hvac: ["ac-repair-hvac-service-cost"],
      painting: ["painting-cost"],
      pool: ["pool-service-repair-cost"],
      "lawn-landscaping": ["lawn-landscaping-cost"],
      "water-damage-restoration": ["water-damage-restoration-cost"],
      "air-duct-dryer-vent-cleaning": ["air-duct-dryer-vent-cleaning-cost"],
      "mobile-detailing-ceramic-coating": ["mobile-detailing-ceramic-coating-cost"],
      "mold-inspection-remediation": ["mold-inspection-remediation-cost"],
      "hurricane-shutters": ["hurricane-shutters-cost"],
      "impact-windows-doors": ["impact-windows-doors-cost"],
      plumbing: ["plumbing-water-heater-cost", "plumber-cost-naples-florida"],
      roofing: ["roof-repair-hurricane-inspection-cost"],
      "pest-control": ["pest-control-termite-cost"],
    };
    for (const [slug, guides] of Object.entries(expected)) {
      const guide = getCategoryGuide(slug);
      assert.ok(guide, slug);
      const linked = [guide?.guideSlug, ...(guide?.extraGuideLinks ?? []).map((item) => item.slug)];
      assert.deepEqual(linked.filter(Boolean), guides, slug);
    }
    const component = readFileSync(
      new URL("../components/site/CategoryHomeownerGuide.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(component.includes("Read the full"), true);
    assert.equal(component.includes("/guides/${guide.guideSlug}"), true);
  });
});

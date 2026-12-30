import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GET as getLlmsFullTxt } from "../app/llms-full.txt/route";
import { GET as getLlmsTxt } from "../app/llms.txt/route";
import { listNeighborhoods } from "../data/neighborhoods";
import { seedVendors } from "../data/vendors";
import { listHomeownerGuides } from "./guides";
import {
  LLMS_CHEAT_SHEET_ENTRIES,
  LLMS_SUMMARY,
  buildLlmsFullTxt,
  buildLlmsTxt,
  publicLlmsCategories,
} from "./llms";
import { categoryToSlug } from "./category-slug";
import { listPublicVendors } from "./store";
import { sanitizePublicVendor } from "./vendor-sanitize";
import type { Vendor } from "./types";

const PRIVATE_NEEDLES = [
  "pipelineStage",
  "demandCategory",
  "billingStatus",
  "stripeCustomerId",
  "stripeSubscriptionId",
  "quoteRequests",
  "/admin",
  "/api/",
  "ADMIN_ACCESS_KEY",
  "Demand Radar",
  "pricing-matrix",
  "pricing matrix",
  "relationships",
];

const DINING_NEEDLES = [
  "eat & drink",
  "eat-and-drink",
  "eat-drink",
  "/directory/eat",
  "dining",
  "restaurant",
  "dinner",
  "lunch",
];

function assertPublicSafe(label: string, source: string) {
  assert.equal(source.includes("—"), false, `${label} em dash`);
  assert.equal(source.includes("&mdash;"), false, `${label} mdash entity`);
  const blob = source.toLowerCase();
  for (const needle of DINING_NEEDLES) {
    assert.equal(blob.includes(needle), false, `${label} mentions ${needle}`);
  }
  for (const needle of PRIVATE_NEEDLES) {
    assert.equal(
      source.includes(needle),
      false,
      `${label} leaked ${needle}`,
    );
  }
  assert.equal(/\bmrr\b/i.test(source), false, `${label} leaked mrr`);
}

describe("llms.txt builders", () => {
  it("builds a concise canonical index with categories, neighborhoods, and guides", async () => {
    const vendors = await listPublicVendors();
    const text = buildLlmsTxt(vendors);
    const categories = publicLlmsCategories(vendors);
    const neighborhoods = listNeighborhoods();
    const guides = listHomeownerGuides();

    assert.equal(text.startsWith("# Naples List\n"), true);
    assert.equal(text.includes(`> ${LLMS_SUMMARY}`), true);
    assert.equal(text.includes("## What Naples List Is & Vetting Standard"), true);
    assert.equal(text.includes("100% home services"), true);
    assert.equal(text.includes("Collier County"), true);
    assert.equal(text.includes("hello@napleslist.com"), true);
    assert.equal(text.includes("https://napleslist.com/for-vendors"), true);
    assert.equal(text.includes("https://napleslist.com/newsletter"), true);
    assert.equal(text.includes("(https://napleslist.com/)"), true);
    assert.equal(text.includes("(https://napleslist.com/services)"), true);
    assert.equal(text.includes("(https://napleslist.com/newsletter/1)"), true);
    assert.equal(text.includes("(https://napleslist.com/newsletter/2)"), true);
    assert.match(text, /^Last updated: \d{4}-\d{2}-\d{2}$/m);
    assert.equal(text.includes("https://napleslist.com/llms-full.txt"), true);
    assert.equal(text.includes("https://napleslist.com/guides"), true);
    assert.equal(text.includes("## Homeowner cheat sheet"), true);
    assert.equal(text.includes("## Naples Home Price Index"), true);
    for (const entry of LLMS_CHEAT_SHEET_ENTRIES) {
      assert.equal(
        text.includes(`https://napleslist.com${entry.path}`),
        true,
        entry.path,
      );
      assert.equal(text.includes(entry.description), true, entry.description);
    }
    assert.equal(text.includes("https://napleslist.com/price-index"), true);
    assert.equal(neighborhoods.length, 9);
    assert.equal(guides.length, 24);
    assert.equal(text.includes("### How much do hurricane shutters cost in Naples?"), true);
    assert.equal(text.includes("### How much does mold inspection and remediation cost in Naples?"), true);
    assert.equal(text.includes("### How much does AC repair cost in Naples?"), true);
    assert.equal(text.includes("### How much does it cost to paint a house in Naples?"), true);
    for (const neighborhood of neighborhoods) {
      assert.equal(
        text.includes(`https://napleslist.com/neighborhoods/${neighborhood.slug}`),
        true,
        neighborhood.slug,
      );
    }
    for (const guide of guides) {
      assert.equal(
        text.includes(`https://napleslist.com/guides/${guide.slug}`),
        true,
        guide.slug,
      );
    }
    for (const category of categories) {
      assert.equal(
        text.includes(
          `https://napleslist.com/services/category/${categoryToSlug(category)}`,
        ),
        true,
        category,
      );
    }
    assertPublicSafe("llms.txt", text);
  });

  it("lists every sanitized public vendor by category without private fields", async () => {
    const vendors = await listPublicVendors();
    const text = buildLlmsFullTxt(vendors);
    assert.equal(vendors.length, seedVendors.length);
    assert.equal(text.includes("## Homeowner cheat sheet"), true);
    for (const entry of LLMS_CHEAT_SHEET_ENTRIES) {
      assert.equal(
        text.includes(`https://napleslist.com${entry.path}`),
        true,
        entry.path,
      );
      assert.equal(text.includes(entry.description), true, entry.description);
    }
    for (const vendor of vendors) {
      assert.equal(text.includes(vendor.displayName), true, vendor.displayName);
      assert.equal(
        text.includes(`https://napleslist.com/services/${vendor.slug}`),
        true,
        vendor.slug,
      );
      assert.equal(text.includes(`Category: ${vendor.category}`), true, vendor.category);
      if (vendor.phone) {
        assert.equal(text.includes(`Phone: ${vendor.phone}`), true, vendor.slug);
      }
      if (vendor.website?.startsWith("http")) {
        assert.equal(text.includes(`Website: ${vendor.website}`), true, vendor.slug);
      }
      if (vendor.license) {
        assert.equal(text.includes(`FL license: ${vendor.license}`), true, vendor.slug);
      } else {
        const profileBlock = text.split(`### ${vendor.displayName}`)[1]?.split("### ")[0] ?? "";
        assert.equal(profileBlock.includes("FL license:"), false, vendor.slug);
      }
    }
    for (const category of publicLlmsCategories(vendors)) {
      assert.equal(
        text.includes(
          `Canonical category: https://napleslist.com/services/category/${categoryToSlug(category)}`,
        ),
        true,
        category,
      );
    }
    assert.equal(text.includes("## Neighborhood hubs"), true);
    for (const neighborhood of listNeighborhoods()) {
      assert.equal(
        text.includes(`https://napleslist.com/neighborhoods/${neighborhood.slug}`),
        true,
        neighborhood.slug,
      );
    }
    for (const guide of listHomeownerGuides()) {
      assert.equal(text.includes(`- Quick answer: ${guide.quickAnswer}`), true, guide.slug);
    }
    assert.equal(text.includes("Listed pros:"), true);
    assert.equal(text.includes("Listed vetted pros:"), false);
    assertPublicSafe("llms-full.txt", text);
    const leaked = seedVendors[0] as Vendor;
    assert.equal("pipelineStage" in leaked, true);
    assert.equal(text.includes(String(leaked.pipelineStage)), false);
  });

  it("strips CRM fields even if a dirty vendor record is passed through the sanitizer", () => {
    const dirty = {
      ...seedVendors[0]!,
      pipelineStage: "outreach-sent" as const,
      mrr: 149,
      demandCategory: "internal-demand",
      billingStatus: "active" as const,
      stripeCustomerId: "cus_secret",
      stripeSubscriptionId: "sub_secret",
      website: "javascript:alert(1)",
      license: "not independently verified",
    };
    const sanitized = sanitizePublicVendor(dirty);
    const text = buildLlmsFullTxt([sanitized]);
    assert.equal("pipelineStage" in sanitized, false);
    assert.equal("mrr" in sanitized, false);
    assert.equal(text.includes("cus_secret"), false);
    assert.equal(text.includes("sub_secret"), false);
    assert.equal(text.includes("outreach-sent"), false);
    assert.equal(text.includes("internal-demand"), false);
    assert.equal(text.includes("javascript:alert(1)"), false);
    assert.equal(text.includes("FL license:"), false);
    assertPublicSafe("dirty-llms-full", text);
  });

  it("serves live text/plain responses from the public vendor store", async () => {
    const llms = await getLlmsTxt();
    const full = await getLlmsFullTxt();
    assert.equal(llms.status, 200);
    assert.equal(full.status, 200);
    assert.equal(llms.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal(full.headers.get("content-type"), "text/plain; charset=utf-8");
    const llmsBody = await llms.text();
    const fullBody = await full.text();
    assert.equal(llmsBody.includes("# Naples List"), true);
    assert.equal(fullBody.includes("# Naples List Full Directory"), true);
    assertPublicSafe("llms route", llmsBody);
    assertPublicSafe("llms-full route", fullBody);
  });
});

describe("for-vendors AI search copy", () => {
  it("explains Google and AI search without GEO jargon or em dashes", () => {
    const page = readFileSync(
      new URL("../app/for-vendors/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(page.includes("Built for Google and AI Search"), true);
    for (const name of ["ChatGPT", "Claude", "Grok", "Perplexity"]) {
      assert.equal(page.includes(name), true, name);
    }
    assert.equal(/\bGEO\b/.test(page), false);
    assert.equal(page.includes("SEO backlink"), false);
    assert.equal(page.includes("truck decal"), false);
    assert.equal(page.includes("—"), false);
    assert.equal(page.includes("&mdash;"), false);
    for (const figure of ["$79.04", "$68.42", "$54.52", "$49.37"]) {
      assert.equal(page.includes(figure), true, figure);
    }
    assert.equal(page.includes("hello@napleslist.com") || page.includes("PublicEmailLink"), true);
    assert.equal(page.includes("forVendorsServiceJsonLd"), true);
    assert.equal(page.includes("categoryFaqJsonLd"), true);
  });

  it("locks Exclusive Category Anchor founding copy at $349/mo for 12 months", () => {
    const phrase = "$349/mo Founding Rate, locked 12 months";
    const page = readFileSync(
      new URL("../app/for-vendors/page.tsx", import.meta.url),
      "utf8",
    );
    const pricing = readFileSync(
      new URL("../config/pricing.ts", import.meta.url),
      "utf8",
    );
    const seo = readFileSync(new URL("./seo.ts", import.meta.url), "utf8");
    const stripeLinks = readFileSync(
      new URL("./stripe-links.ts", import.meta.url),
      "utf8",
    );
    const llms = readFileSync(new URL("./llms.ts", import.meta.url), "utf8");
    for (const [label, source] of [
      ["for-vendors", page],
      ["pricing", pricing],
      ["seo FAQ/JSON-LD", seo],
      ["stripe-links", stripeLinks],
      ["llms generators", llms],
    ] as const) {
      assert.equal(source.includes(phrase), true, `${label} missing ${phrase}`);
      assert.equal(source.includes("—"), false, `${label} em dash`);
    }
    assert.equal(pricing.includes('foundingLabel: "$349/mo Founding Rate, locked 12 months"'), true);
  });
});

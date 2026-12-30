import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { seedVendors } from "@/data/vendors";
import type { Vendor } from "@/lib/types";
import {
  getHoaPartner,
  hoaPartnerConfigContainsBannedName,
  listDraftHoaPartnerPaths,
  listHoaPartners,
} from "@/data/hoa-partners";
import {
  buildHoaTradeSections,
  HOA_INDEPENDENCE_NOTE,
  hoaVendorPaidLabel,
  hoaVendorShowsSeal,
} from "@/lib/hoa-partners";
import { normalizePartnerRef, partnerRefFromSearch } from "@/lib/partner-ref";
import { qrCodeSvg } from "@/lib/qr-svg";
import { buildSitemapEntries, robotsConfig } from "@/lib/seo";
import { buildLlmsTxt, buildLlmsFullTxt } from "@/lib/llms";

function walkFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walkFiles(path, out);
    else out.push(path);
  }
  return out;
}

describe("HOA community partner template", () => {
  it("defines the sample partner as draft with placeholder name", () => {
    const partner = getHoaPartner("sample");
    assert.ok(partner);
    assert.equal(partner!.name, "Sample Community Association");
    assert.equal(partner!.status, "draft");
    assert.equal(partner!.code, "sample");
  });

  it("keeps draft /hoa pages out of the sitemap and disallowed in robots", () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.equal(urls.some((url) => url.includes("/hoa")), false);
    const rules = robotsConfig().rules;
    const list = Array.isArray(rules) ? rules : [rules];
    for (const rule of list) {
      const disallow = rule.disallow ?? [];
      for (const path of listDraftHoaPartnerPaths()) {
        assert.equal(disallow.includes(path), true, path);
      }
    }
  });

  it("excludes draft /hoa paths from llms text", () => {
    const short = buildLlmsTxt(seedVendors);
    const full = buildLlmsFullTxt(seedVendors);
    assert.equal(short.includes("/hoa"), false);
    assert.equal(full.includes("/hoa"), false);
  });

  it("fails if Briarwood appears under HOA sources or pages", () => {
    const roots = [
      new URL("../data/hoa-partners.ts", import.meta.url),
      new URL("../app/hoa", import.meta.url),
      new URL("../lib/hoa-partners.ts", import.meta.url),
    ];
    const files: string[] = [];
    for (const root of roots) {
      const path = root.pathname;
      if (statSync(path).isDirectory()) walkFiles(path, files);
      else files.push(path);
    }
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      assert.equal(
        hoaPartnerConfigContainsBannedName(text),
        false,
        file,
      );
      assert.equal(/\bbriarwood\b/i.test(text), false, file);
    }
    const partnerPage = readFileSync(
      new URL("../app/hoa/[partner]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(partnerPage.includes("hideNeighborhoodLinks"), true);
  });

  it("orders seal holders first within a trade and builds QR SVG locally", () => {
    const sections = buildHoaTradeSections(seedVendors);
    assert.ok(sections.length > 0);
    for (const section of sections) {
      let seenNonSeal = false;
      for (const vendor of section.vendors) {
        if (hoaVendorShowsSeal(vendor)) {
          assert.equal(seenNonSeal, false, section.category);
        } else {
          seenNonSeal = true;
        }
      }
    }
    const svg = qrCodeSvg("https://napleslist.com/hoa/sample?ref=sample");
    assert.equal(svg.startsWith("<svg"), true);
    assert.equal(svg.includes("http://api.qrserver"), false);
    assert.equal(HOA_INDEPENDENCE_NOTE.includes("not an association endorsement"), true);
  });

  it("normalizes partner ref codes", () => {
    assert.equal(normalizePartnerRef("Sample"), "sample");
    assert.equal(normalizePartnerRef("bad code"), null);
    assert.equal(partnerRefFromSearch("?ref=sample&x=1"), "sample");
    assert.equal(listHoaPartners().length >= 1, true);
  });

  it("marks seal holders and paid placements from vendor flags", () => {
    const base = seedVendors[0]!;
    const sealed: Vendor = {
      ...base,
      sealIssued: true,
      claimed: true,
      listingTier: "preferred",
      preferred: true,
      billingStatus: "active",
    };
    const paid: Vendor = {
      ...base,
      slug: "paid-fixture",
      sealIssued: false,
      claimed: true,
      listingTier: "anchor",
      preferred: false,
      billingStatus: "active",
    };
    assert.equal(hoaVendorShowsSeal(sealed), true);
    assert.equal(hoaVendorShowsSeal(paid), false);
    assert.equal(hoaVendorPaidLabel(paid)?.includes("Paid placement"), true);
    const sections = buildHoaTradeSections([paid, sealed]);
    const section = sections.find((row) => row.vendors.length >= 2);
    if (section) {
      assert.equal(section.vendors[0]?.sealIssued, true);
    }
  });
});

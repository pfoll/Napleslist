import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  FOR_VENDORS_FAQS,
  SITE_LOGO_PATH,
  categoryFaqJsonLd,
  forVendorsServiceJsonLd,
  organizationJsonLd,
} from "./seo";

const ROOT = join(process.cwd());

function readRepo(relative: string) {
  return readFileSync(join(ROOT, relative), "utf8");
}

function walkFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function assertNoEmDash(label: string, value: string) {
  assert.equal(value.includes("—"), false, label);
  assert.equal(value.includes("&mdash;"), false, label);
}

describe("phase 8 brand, badges, vendor copy, and redirects", () => {
  it("permanently redirects /briarwood to /neighborhoods/briarwood", () => {
    const config = readRepo("next.config.ts");
    assert.equal(
      config.includes(
        '{ source: "/briarwood", destination: "/neighborhoods/briarwood", permanent: true }',
      ),
      true,
    );
  });

  it("ships Direction 1 logos, favicons, and 2027 transparent seals", () => {
    for (const relative of [
      "public/brand/naples-list-navbar-light.svg",
      "public/brand/naples-list-navbar-dark.svg",
      "public/brand/naples-list-stacked-light.png",
      "public/brand/naples-list-stacked-dark.png",
      "public/favicon.ico",
      "public/favicon.svg",
      "public/favicon-32x32.png",
      "public/apple-touch-icon-180x180.png",
      "src/app/favicon.ico",
      "src/app/icon.svg",
      "src/app/apple-icon.png",
      "public/badges/naples-list-founding-vendor-2027-dark.svg",
      "public/badges/naples-list-founding-vendor-2027-light.svg",
      "public/badges/naples-list-preferred-vendor-2027-dark.svg",
      "public/badges/naples-list-preferred-vendor-2027-light.svg",
      "public/badges/naples-list-founding-vendor-2027-dark.png",
      "public/badges/naples-list-founding-vendor-2027-light.png",
      "public/badges/naples-list-preferred-vendor-2027-dark.png",
      "public/badges/naples-list-preferred-vendor-2027-light.png",
    ]) {
      assert.equal(existsSync(join(ROOT, relative)), true, relative);
    }
    assert.equal(existsSync(join(ROOT, "src/app/icon.png")), false);
    assert.equal(existsSync(join(ROOT, "public/badges/preferred-vendor-badge-light.jpg")), false);
    assert.equal(existsSync(join(ROOT, "public/badges/preferred-vendor-badge-dark.jpg")), false);
    assert.equal(SITE_LOGO_PATH, "/brand/naples-list-stacked-light.png");
    assert.equal(
      organizationJsonLd().logo,
      "https://napleslist.com/brand/naples-list-stacked-light.png",
    );
  });

  it("keeps 2026 badge JPGs, SEO backlink claims, and truck decal claims off the public vendor surfaces", () => {
    const files = walkFiles(join(ROOT, "src")).concat(walkFiles(join(ROOT, "public")));
    for (const file of files) {
      if (!/\.(ts|tsx|js|jsx|css|json|svg|md)$/.test(file)) continue;
      if (file.endsWith(".test.ts")) continue;
      const source = readFileSync(file, "utf8");
      assert.equal(source.includes("preferred-vendor-badge-light.jpg"), false, file);
      assert.equal(source.includes("preferred-vendor-badge-dark.jpg"), false, file);
      assert.equal(source.includes("Preferred Vendor 2026"), false, file);
    }

    const vendorCopy = [
      "src/app/for-vendors/page.tsx",
      "src/app/page.tsx",
      "src/config/pricing.ts",
      "src/lib/seo.ts",
      "src/components/site/EmbedSealStudio.tsx",
    ]
      .map((relative) => readRepo(relative))
      .join("\n")
      .toLowerCase();
    assert.equal(vendorCopy.includes("seo backlink"), false);
    assert.equal(vendorCopy.includes("backlink"), false);
    assert.equal(vendorCopy.includes("truck decal"), false);
    assert.equal(vendorCopy.includes("decal"), false);
  });

  it("leads /for-vendors with verified Collier County CPC figures and matching JSON-LD", () => {
    const page = readRepo("src/app/for-vendors/page.tsx");
    for (const figure of ["$79.04", "$68.42", "$54.52", "$49.37", "$99/mo"]) {
      assert.equal(page.includes(figure), true, figure);
    }
    const badge = readRepo("src/components/brand/PreferredVendorBadge.tsx");
    assert.equal(page.includes('kind="founding"'), true);
    assert.equal(page.includes('kind="preferred"'), true);
    assert.equal(badge.includes("naples-list-founding-vendor-2027"), true);
    assert.equal(badge.includes("naples-list-preferred-vendor-2027"), true);
    assert.equal(page.includes("2026"), false);
    assert.equal(badge.includes("2026"), false);

    const service = forVendorsServiceJsonLd();
    const faq = categoryFaqJsonLd([...FOR_VENDORS_FAQS]);
    const serialized = JSON.stringify({ service, faq, faqs: FOR_VENDORS_FAQS });
    for (const figure of ["$79.04", "$68.42", "$54.52", "$49.37"]) {
      assert.equal(serialized.includes(figure), true, figure);
    }
    assert.equal(service["@type"], "Service");
    assert.equal(faq["@type"], "FAQPage");
    assertNoEmDash("for-vendors-page", page);
    assertNoEmDash("for-vendors-schema", serialized);
  });

  it("keeps modified public copy free of em dashes", () => {
    for (const relative of [
      "src/app/for-vendors/page.tsx",
      "src/app/page.tsx",
      "src/app/layout.tsx",
      "src/app/opengraph-image.tsx",
      "src/config/pricing.ts",
      "src/lib/seo.ts",
      "src/components/brand/BrandLogo.tsx",
      "src/components/brand/PreferredVendorBadge.tsx",
      "src/components/site/SiteHeader.tsx",
      "src/components/site/SiteFooter.tsx",
      "src/components/site/EmbedSealStudio.tsx",
    ]) {
      assertNoEmDash(relative, readRepo(relative));
    }
  });
});

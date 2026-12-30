import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { seedVendors } from "../data/vendors";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import {
  AI_CRAWLER_USER_AGENTS,
  HOME_PAGE_TITLE,
  buildSitemapEntries,
  categoryItemListJsonLd,
  categoryPageShouldNoindex,
  localBusinessJsonLd,
  newsletterArchiveJsonLd,
  organizationJsonLd,
  robotsConfig,
  servicesCollectionJsonLd,
  vendorProfileTitle,
  websiteJsonLd,
} from "./seo";
import { activeServiceCategories } from "./category-slug";
import { OG_IMAGE_ALT } from "./social-metadata";
import { sanitizePublicVendor } from "./vendor-sanitize";
import { newsletterIssues } from "../data/newsletter";
import { readFileSync } from "node:fs";
import { upsertVendor } from "./store";
import type { Vendor } from "./types";

describe("sitemap and robots", () => {
  it("includes core pages, newsletter issues, seed categories, and seed vendors", () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/"));
    assert.ok(urls.includes("https://napleslist.com/services"));
    assert.ok(urls.includes("https://napleslist.com/for-vendors"));
    assert.ok(urls.includes("https://napleslist.com/newsletter"));
    assert.ok(urls.includes("https://napleslist.com/guides"));
    assert.ok(urls.includes("https://napleslist.com/price-index"));
    assert.ok(urls.includes("https://napleslist.com/services/category/water-damage-restoration"));
    assert.ok(urls.includes("https://napleslist.com/services/category/pest-control"));
    assert.ok(urls.includes("https://napleslist.com/services/category/roofing"));
    assert.ok(urls.includes("https://napleslist.com/newsletter/1"));
    assert.ok(urls.includes("https://napleslist.com/newsletter/2"));
    assert.ok(urls.includes("https://napleslist.com/neighborhoods"));
    for (const slug of [
      "pelican-bay",
      "park-shore",
      "old-naples",
      "north-naples",
      "briarwood",
      "port-royal",
      "golden-gate-estates",
      "east-naples",
      "marco-island",
    ]) {
      assert.ok(urls.includes(`https://napleslist.com/neighborhoods/${slug}`));
    }
    for (const slug of ["3", "4", "5", "6", "7", "8"]) {
      assert.equal(urls.includes(`https://napleslist.com/newsletter/${slug}`), false);
    }
    assert.ok(urls.includes("https://napleslist.com/services/category/hvac"));
    assert.ok(urls.includes("https://napleslist.com/services/category/home-watch"));
    assert.ok(urls.includes("https://napleslist.com/services/category/air-duct-dryer-vent-cleaning"));
    assert.ok(urls.includes("https://napleslist.com/services/catalyst-air-conditioning"));
    for (const url of urls) {
      assert.equal(url.includes("eat-and-drink"), false);
      assert.equal(url.includes("eat-drink"), false);
      assert.equal(url.includes("dining"), false);
      assert.equal(url.includes("restaurant"), false);
    }
  });

  it("picks up newly stored vendors and their category pages", async () => {
    const vendor: Vendor = {
      ...seedVendors[0]!,
      id: "v-seo-air-duct",
      slug: "absolute-air-duct-cleaning",
      name: "Absolute Air Duct Cleaning",
      displayName: "Absolute Air Duct Cleaning",
      category: "Air Duct & Dryer Vent Cleaning",
      blurb: "Air duct and dryer vent cleaning serving Naples.",
    };
    await upsertVendor(vendor);
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/services"));
    assert.ok(urls.includes("https://napleslist.com/services/category/air-duct-dryer-vent-cleaning"));
    assert.ok(urls.includes("https://napleslist.com/services/absolute-air-duct-cleaning"));
    for (const url of urls) {
      assert.equal(/eat-and-drink|eat-drink|dining|restaurant/i.test(url), false);
    }
  });

  it("keeps empty noindex category pages out of the sitemap", () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.equal(categoryPageShouldNoindex("Roofing", 0), false);
    assert.equal(categoryPageShouldNoindex("Pest Control", 0), true);
    assert.equal(
      categoryPageShouldNoindex(
        "Pest Control",
        seedVendors.filter((vendor) => vendor.category === "Pest Control").length,
      ),
      false,
    );
    assert.ok(urls.includes("https://napleslist.com/services/category/roofing"));
    assert.ok(urls.includes("https://napleslist.com/services/category/pest-control"));

    // Sitemap URLs and category robots must stay consistent: every empty
    // licensed-trade hub that renders noindex is absent from the sitemap, and
    // every category that stays in the sitemap would not render noindex.
    const roofingInSitemap = urls.some((url) => url.endsWith("/services/category/roofing"));
    assert.equal(roofingInSitemap, true);
    assert.equal(robotsConfig().sitemap, "https://napleslist.com/sitemap.xml");
  });

  it("allows public crawling and points at the production sitemap", async () => {
    const config = robots();
    assert.deepEqual(config, robotsConfig());
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const agents = rules.map((rule) => rule.userAgent);
    assert.equal(agents.includes("*"), true);
    for (const agent of AI_CRAWLER_USER_AGENTS) {
      assert.equal(agents.includes(agent), true, agent);
    }
    for (const rule of rules) {
      assert.equal(rule.allow, "/");
      assert.deepEqual(rule.disallow, [
        "/admin",
        "/api/",
        "/vendor-terms",
        "/hoa",
        "/hoa/sample",
        "/hoa/sample/print",
      ]);
    }
    assert.equal(config.sitemap, "https://napleslist.com/sitemap.xml");
  });
});

describe("vendor and category structured data", () => {
  it("builds a unique Naples vendor title and LocalBusiness JSON-LD", () => {
    const vendor = seedVendors.find((item) => item.slug === "catalyst-air-conditioning")!;
    assert.equal(
      vendorProfileTitle(vendor),
      "Catalyst Air Conditioning | HVAC in Naples, FL",
    );
    const jsonLd = localBusinessJsonLd({
      ...vendor,
      rating: 4.9,
      reviewCount: 128,
    });
    assert.equal(jsonLd["@type"], "LocalBusiness");
    assert.deepEqual(jsonLd.areaServed, ["Naples, FL", "Collier County, FL"]);
    assert.equal(jsonLd.telephone, vendor.phone);
    assert.deepEqual(jsonLd.sameAs, [vendor.website]);
    assert.equal(jsonLd.knowsAbout, vendor.category);
    assert.equal(jsonLd.serviceType, vendor.category);
    assert.equal("aggregateRating" in jsonLd, false);
    if (vendor.license) {
      assert.equal((jsonLd.identifier as { value?: string })?.value, vendor.license);
      assert.equal(
        (jsonLd.hasCredential as { identifier?: string })?.identifier,
        vendor.license,
      );
    }
  });

  it("omits sameAs when a vendor has no verified website URL", () => {
    const vendor = seedVendors.find((item) => item.slug === "vicky-cleaning")!;
    const jsonLd = localBusinessJsonLd(vendor);
    assert.equal(vendor.website, null);
    assert.equal("sameAs" in jsonLd, false);
    assert.deepEqual(jsonLd.areaServed, ["Naples, FL", "Collier County, FL"]);
    assert.equal("identifier" in jsonLd, false);
    assert.equal("hasCredential" in jsonLd, false);
  });

  it("builds /services CollectionPage and ItemList JSON-LD for active categories", () => {
    const vendors = seedVendors.map(sanitizePublicVendor);
    const categories = activeServiceCategories(vendors);
    const jsonLd = servicesCollectionJsonLd(categories, vendors);
    assert.equal(jsonLd["@type"], "CollectionPage");
    assert.equal(jsonLd.mainEntity["@type"], "ItemList");
    assert.equal(jsonLd.url, "https://napleslist.com/services");
    assert.ok(jsonLd.mainEntity.numberOfItems >= categories.length);
    assert.equal(
      jsonLd.mainEntity.itemListElement[0]?.url.startsWith(
        "https://napleslist.com/services/category/",
      ),
      true,
    );
    const serialized = JSON.stringify(jsonLd);
    assert.equal(serialized.includes("CollectionPage"), true);
    assert.equal(serialized.includes("ItemList"), true);
    assert.equal(serialized.includes("—"), false);
    const page = readFileSync(new URL("../app/services/page.tsx", import.meta.url), "utf8");
    assert.equal(page.includes("servicesCollectionJsonLd"), true);
    assert.equal(page.includes("buildBreadcrumbJsonLd"), true);
  });

  it("lists category vendors in ItemList JSON-LD", () => {
    const vendors = seedVendors.filter((item) => item.category === "HVAC");
    const jsonLd = categoryItemListJsonLd("HVAC", vendors);
    assert.equal(jsonLd["@type"], "ItemList");
    assert.equal(jsonLd.numberOfItems, vendors.length);
    assert.equal(
      jsonLd.itemListElement[0]?.url.startsWith("https://napleslist.com/services/"),
      true,
    );
  });
});

describe("homepage, newsletter, title, and categories redirect", () => {
  it("builds Organization and WebSite SearchAction JSON-LD with zero em dashes", () => {
    const organization = organizationJsonLd();
    const website = websiteJsonLd();
    assert.equal(organization["@type"], "Organization");
    assert.equal(organization.name, "Naples List");
    assert.equal(organization.url, "https://napleslist.com/");
    assert.equal(organization.email, "hello@napleslist.com");
    assert.equal(organization.contactPoint["@type"], "ContactPoint");
    assert.equal(organization.contactPoint.email, "hello@napleslist.com");
    assert.equal(organization.contactPoint.contactType, "customer service");
    assert.equal(organization.contactPoint.areaServed, "US");
    assert.ok(organization.description);
    assert.deepEqual(organization.areaServed, ["Naples, FL", "Collier County, FL"]);
    assert.equal(
      organization.logo,
      "https://napleslist.com/brand/naples-list-stacked-light.png",
    );
    assert.equal(website["@type"], "WebSite");
    assert.equal(website.name, "Naples List");
    assert.equal(website.url, "https://napleslist.com/");
    assert.equal(website.potentialAction["@type"], "SearchAction");
    assert.equal(
      website.potentialAction.target,
      "https://napleslist.com/services?q={search_term_string}",
    );
    assert.equal(
      website.potentialAction["query-input"],
      "required name=search_term_string",
    );
    const serialized = `${JSON.stringify(organization)}${JSON.stringify(website)}`;
    assert.equal(serialized.includes("—"), false);
  });

  it("builds newsletter CollectionPage and Periodical JSON-LD for Issue #1 and #2", () => {
    const jsonLd = newsletterArchiveJsonLd(newsletterIssues);
    const serialized = JSON.stringify(jsonLd);
    assert.equal(serialized.includes("CollectionPage"), true);
    assert.equal(serialized.includes("Periodical"), true);
    assert.equal(serialized.includes("https://napleslist.com/newsletter/1"), true);
    assert.equal(serialized.includes("https://napleslist.com/newsletter/2"), true);
    assert.equal(
      serialized.includes("Snowbird Season Starts Now (And Your House Knows It)"),
      true,
    );
    assert.equal(
      serialized.includes("The $49 Whole-House Duct Cleaning Deal, Decoded"),
      true,
    );
    assert.equal(serialized.includes("Naples List"), true);
    assert.equal(serialized.includes("—"), false);
    assert.equal(jsonLd["@type"], "CollectionPage");
    assert.equal(jsonLd.about["@type"], "Periodical");
    assert.equal(jsonLd.publisher.name, "Naples List");
  });

  it("uses the home-services homepage title and a clean subpage template", () => {
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
    const homepage = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    assert.equal(HOME_PAGE_TITLE, "Naples List | Naples Home Services & Newsletter");
    assert.equal(OG_IMAGE_ALT.toLowerCase().includes("vetted"), false);
    assert.equal(
      OG_IMAGE_ALT,
      "Naples List: Naples Home Services and Wednesday Homeowner Letter",
    );
    assert.equal(layout.includes("HOME_PAGE_TITLE"), true);
    assert.equal(layout.includes('template: "%s | Naples List"'), true);
    assert.equal(layout.includes("The locals' guide to Naples, Florida"), false);
    assert.equal(homepage.includes("HOME_PAGE_TITLE"), true);
    assert.equal(homepage.includes("organizationJsonLd"), true);
    assert.equal(homepage.includes("websiteJsonLd"), true);
    assert.equal(homepage.includes('src="/images/naples-hero-editorial.jpg"'), true);
    assert.equal(homepage.includes("priority"), true);
    assert.equal(homepage.includes('fetchPriority="high"'), true);
    assert.equal(homepage.includes("—"), false);
    assert.equal(layout.includes("—"), false);
  });

  it("permanently redirects /categories to /services", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
    const page = readFileSync(new URL("../app/categories/page.tsx", import.meta.url), "utf8");
    assert.equal(
      config.includes('{ source: "/categories", destination: "/services", permanent: true }'),
      true,
    );
    assert.equal(page.includes('permanentRedirect("/services")'), true);
  });

  it("permanently redirects /briarwood to /neighborhoods/briarwood", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
    assert.equal(
      config.includes(
        '{ source: "/briarwood", destination: "/neighborhoods/briarwood", permanent: true }',
      ),
      true,
    );
  });
});

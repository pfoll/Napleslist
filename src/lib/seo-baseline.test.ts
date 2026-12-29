import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import sitemap from "../app/sitemap";
import { DIRECTORY_CATEGORIES } from "../data/directory";
import { listNeighborhoods } from "../data/neighborhoods";
import { newsletterIssues } from "../data/newsletter";
import { seedVendors } from "../data/vendors";
import { activeServiceCategories, categoryToSlug, vendorsInCategory } from "./category-slug";
import { getHomeownerGuide, listHomeownerGuides } from "./guides";
import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";
import { parsePostalAddress, postalAddressJsonLd } from "./postal-address";
import {
  FOR_VENDORS_DESCRIPTION,
  HOME_PAGE_DESCRIPTION,
  HOME_PAGE_TITLE,
  HOME_PAGE_URL,
  buildSitemapEntries,
  catalogLastUpdated,
  categoryPageDescription,
  categoryPageTitle,
  guidePageTitle,
  localBusinessJsonLd,
  metaCharCount,
  neighborhoodPageDescription,
  neighborhoodPageTitle,
  organizationJsonLd,
  vendorProfileDescription,
  vendorProfileTitle,
  websiteJsonLd,
} from "./seo";
import { listPublicVendors } from "./store";

const DIRECTORY_SEO = {
  events: {
    title: "Naples Events | Naples List",
    description:
      "Naples arts and community events, with standing cultural institutions and sourced weekly notes. Naples List does not invent event dates.",
  },
  live: {
    title: "Naples Home Watch & Household Services | Naples List",
    description:
      "Home watch, design, and household services seasonal Naples homeowners use when the house sits empty for the summer.",
  },
  play: {
    title: "Things to Do in Naples, FL | Naples List",
    description:
      "Beaches, gardens, and outdoor institutions for an unhurried Naples week, from Naples Pier to Naples Botanical Garden.",
  },
  shop: {
    title: "Naples Shopping Districts | Naples List",
    description:
      "Naples shopping districts worth an afternoon, including Fifth Avenue South and Third Street South.",
  },
  stay: {
    title: "Where to Stay in Naples, FL | Naples List",
    description:
      "Beach resorts and in-town inns for visiting family in Naples, FL. Established properties, not a booking engine.",
  },
} as const;

function collectIndexableMeta() {
  const pages: Array<{ url: string; title: string; description: string }> = [
    { url: HOME_PAGE_URL, title: HOME_PAGE_TITLE, description: HOME_PAGE_DESCRIPTION },
    {
      url: "https://napleslist.com/services",
      title: "Home Services in Naples, FL | Naples List",
      description:
        "Browse vetted Naples home services by trade and neighborhood. Claimed featured memberships sit first when a seat is filled, then public listings.",
    },
    {
      url: "https://napleslist.com/for-vendors",
      title: "For Vendors | Naples List",
      description: FOR_VENDORS_DESCRIPTION,
    },
    {
      url: "https://napleslist.com/newsletter",
      title: "Wednesday Letter Archive: Naples Homeowners | Naples List",
      description:
        "Archive of the Naples List Wednesday letter for Naples and Collier County homeowners: seasonal house checks, local cost context, and vetted pros.",
    },
    {
      url: "https://napleslist.com/guides",
      title: "Naples Homeowner Guides | Naples List",
      description:
        "Local Naples and Collier County homeowner guides: cost ranges, hurricane-season prep, snowbird house closing, and hiring checks.",
    },
    {
      url: "https://napleslist.com/neighborhoods",
      title: "Naples Neighborhood Home Services | Naples List",
      description:
        "Home services by Naples area neighborhood: local housing, salt air, flood zone, HOA, and permit notes, plus vetted pros and homeowner cost guides.",
    },
  ];

  for (const issue of newsletterIssues) {
    pages.push({
      url: `https://napleslist.com/newsletter/${issue.slug}`,
      title: issue.seoTitle,
      description: issue.description,
    });
  }

  for (const guide of listHomeownerGuides()) {
    pages.push({
      url: `https://napleslist.com/guides/${guide.slug}`,
      title: guidePageTitle(guide),
      description: guide.description,
    });
  }
  for (const neighborhood of listNeighborhoods()) {
    pages.push({
      url: `https://napleslist.com/neighborhoods/${neighborhood.slug}`,
      title: neighborhood.title,
      description: neighborhood.description,
    });
  }
  for (const category of activeServiceCategories(seedVendors)) {
    pages.push({
      url: `https://napleslist.com/services/category/${categoryToSlug(category)}`,
      title: categoryPageTitle(category),
      description: categoryPageDescription(category),
    });
  }
  for (const vendor of seedVendors) {
    pages.push({
      url: `https://napleslist.com/services/${vendor.slug}`,
      title: vendorProfileTitle(vendor),
      description: vendorProfileDescription(vendor),
    });
  }
  for (const slug of DIRECTORY_CATEGORIES) {
    pages.push({
      url: `https://napleslist.com/directory/${slug}`,
      title: DIRECTORY_SEO[slug].title,
      description: DIRECTORY_SEO[slug].description,
    });
  }
  return pages;
}

describe("SEO baseline invariants", () => {
  it("keeps sitemap lastmod stable, dated, and free of request-time clocks", async () => {
    const first = buildSitemapEntries(seedVendors);
    const second = buildSitemapEntries(seedVendors);
    assert.deepEqual(
      first.map((entry) => [entry.url, entry.lastModified]),
      second.map((entry) => [entry.url, entry.lastModified]),
    );
    const live = await sitemap();
    assert.equal(live[0]?.url, HOME_PAGE_URL);
    const today = new Date().toISOString().slice(0, 10);
    for (const entry of live) {
      const lastmod = String(entry.lastModified ?? "");
      assert.match(lastmod, /^\d{4}-\d{2}-\d{2}/, entry.url);
      assert.equal(lastmod.slice(0, 10) <= today, true, entry.url);
    }
    const source = readFileSync(new URL("./seo.ts", import.meta.url), "utf8");
    assert.equal(source.includes("new Date()"), false);
    assert.equal(source.includes("Date.now()"), false);
  });

  it("aligns homepage canonical, Open Graph, and JSON-LD on the trailing-slash URL", () => {
    assert.equal(HOME_PAGE_URL, "https://napleslist.com/");
    assert.equal(organizationJsonLd().url, HOME_PAGE_URL);
    assert.equal(websiteJsonLd().url, HOME_PAGE_URL);
    const homepage = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
    assert.equal(homepage.includes('path: "/"'), true);
    assert.equal(layout.includes('https://napleslist.com/'), true);
    assert.equal(layout.includes("https://napleslist.com/llms.txt"), true);
  });

  it("parses PostalAddress fields and keeps non-Naples cities intact", () => {
    const catalyst = seedVendors.find((vendor) => vendor.slug === "catalyst-air-conditioning")!;
    const parsed = parsePostalAddress(catalyst.address);
    assert.equal(parsed.streetAddress, "12165 Metro Parkway, Unit 1");
    assert.equal(parsed.addressLocality, "Fort Myers");
    assert.equal(parsed.postalCode, "33966");

    const expected: Record<string, { street?: string; city: string; zip: string }> = {
      "bastos-pavers": { street: "3251 Old Metro Pkwy", city: "Fort Myers", zip: "33916" },
      "catalyst-air-conditioning": {
        street: "12165 Metro Parkway, Unit 1",
        city: "Fort Myers",
        zip: "33966",
      },
      "grace-electric-of-swfl": { street: "18277 Fern Rd", city: "Fort Myers", zip: "33967" },
      "jackrabbit-air-conditioning": {
        street: "17341 Alico Center Rd, Unit B",
        city: "Fort Myers",
        zip: "33967",
      },
      "nbs-painting-services": {
        street: "8359 Beacon Blvd Suite 104",
        city: "Fort Myers",
        zip: "33907",
      },
      "patricks-remodeling-and-more-llc-p-r-a-m": { city: "Fort Myers", zip: "33907" },
      "absolute-air-duct-cleaning": {
        street: "505 Soleado Way",
        city: "Fort Myers",
        zip: "33966",
      },
      "cruz-drywall-stucco-corp": {
        street: "18165 Matanzas Rd",
        city: "San Carlos",
        zip: "33967",
      },
      "hancock-plumbing": { street: "4573 Exchange Avenue", city: "Naples", zip: "34104" },
    };

    for (const vendor of seedVendors) {
      const jsonLd = localBusinessJsonLd(vendor);
      const address = jsonLd.address as Record<string, string | undefined>;
      const street = address.streetAddress ?? "";
      assert.equal(
        /,\s*(Naples|Fort Myers|Ft\.? Myers|San Carlos|Bonita Springs|Estero)\b|\b(FL|Florida)\b|United States|,\s*\d{5}\b|^(Showroom|Office):/.test(
          street,
        ),
        false,
        `${vendor.slug} ${street}`,
      );
      if (street) assert.match(String(address.postalCode ?? ""), /^\d{5}$/, vendor.slug);
      assert.equal(address.addressRegion, "FL", vendor.slug);
      assert.equal(address.addressCountry, "US", vendor.slug);
      const want = expected[vendor.slug];
      if (!want) continue;
      assert.equal(address.addressLocality, want.city, vendor.slug);
      assert.equal(address.postalCode, want.zip, vendor.slug);
      if (want.street) assert.equal(address.streetAddress, want.street, vendor.slug);
      else assert.equal("streetAddress" in address, false, vendor.slug);
      assert.deepEqual(jsonLd.areaServed, ["Naples, FL", "Collier County, FL"]);
    }

    const noAddress = postalAddressJsonLd(null, "Naples, FL");
    assert.equal(noAddress.addressLocality, "Naples");
    assert.equal("streetAddress" in noAddress, false);

    const terra = seedVendors.find((vendor) => vendor.slug === "terra-garden-solutions")!;
    const terraLd = localBusinessJsonLd(terra);
    const terraAddress = terraLd.address as Record<string, string | undefined>;
    assert.equal("addressLocality" in terraAddress, false);
    assert.equal(terraAddress.addressRegion, "FL");
    assert.equal(terraAddress.addressCountry, "US");
    assert.deepEqual(terraLd.areaServed, ["Bonita Springs, FL", "Naples, FL"]);
    assert.equal(String(terra.blurb).includes("329-7657"), false);
  });

  it("serves a neighborhoods index and noindexes directory pages", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
    assert.equal(
      config.includes('{ source: "/neighborhoods", destination: "/services", permanent: true }'),
      false,
    );
    const page = readFileSync(new URL("../app/neighborhoods/page.tsx", import.meta.url), "utf8");
    assert.equal(page.includes("Naples Area Neighborhoods"), true);
    assert.equal(page.includes("neighborhoodsIndexJsonLd"), true);
    assert.equal(page.includes('permanentRedirect("/services")'), false);
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/neighborhoods"));
    const directory = readFileSync(
      new URL("../app/directory/[category]/page.tsx", import.meta.url),
      "utf8",
    );
    assert.equal(directory.includes("index: false"), true);
    assert.equal(directory.includes("follow: true"), true);
    const robots = readFileSync(new URL("../app/robots.ts", import.meta.url), "utf8");
    assert.equal(robots.toLowerCase().includes("directory"), false);
    assert.equal(urls.some((url) => url.includes("/directory/")), false);
  });

  it("keeps newsletter dates on the public publish day", () => {
    assert.equal(newsletterIssues.length, 2);
    for (const issue of newsletterIssues) {
      assert.equal(issue.isoDate, "2026-12-28");
      assert.equal(issue.isoDate <= "2026-12-28", true);
      assert.equal(issue.weekdayDateLabel.includes("December 28, 2026"), true);
      assert.equal(issue.seoTitle.includes("—"), false);
      assert.equal(issue.description.includes("—"), false);
      assert.equal(metaCharCount(issue.seoTitle) <= 60, true, issue.seoTitle);
      assert.equal(metaCharCount(issue.description) <= 155, true, issue.description);
      assert.equal(metaCharCount(issue.description) >= 70, true, issue.description);
    }
  });

  it("enforces unique titles <= 60 and descriptions between 70 and 160", () => {
    const pages = collectIndexableMeta();
    const titles = new Map<string, string>();
    const descriptions = new Map<string, string>();
    for (const page of pages) {
      assert.equal(metaCharCount(page.title) <= 60, true, `${page.url} title ${page.title}`);
      assert.equal(metaCharCount(page.title) >= 1, true, page.url);
      assert.equal(
        metaCharCount(page.description) <= 160,
        true,
        `${page.url} description ${metaCharCount(page.description)} ${page.description}`,
      );
      assert.equal(
        metaCharCount(page.description) >= 70,
        true,
        `${page.url} short description ${page.description}`,
      );
      assert.equal(page.title.includes("—"), false, page.url);
      assert.equal(page.description.includes("—"), false, page.url);
      assert.equal(titles.has(page.title), false, `duplicate title ${page.title}`);
      assert.equal(
        descriptions.has(page.description),
        false,
        `duplicate description ${page.description}`,
      );
      titles.set(page.title, page.url);
      descriptions.set(page.description, page.url);
    }
    assert.ok(pages.length >= 118);
  });

  it("publishes the home watch guide with Quick Answer, table, and matching FAQs", () => {
    const guide = getHomeownerGuide("home-watch-cost");
    assert.ok(guide);
    assert.equal(guide?.title, "Home Watch Cost Guide for Naples");
    assert.equal(guidePageTitle(guide!), "Home Watch Cost Guide for Naples | Naples List");
    assert.equal((guide?.quickAnswer ?? "").split(/\s+/).filter(Boolean).length, 51);
    assert.equal((guide?.priceTable?.length ?? 0) >= 8, true);
    assert.equal(guide?.faqs.length, 4);
    assert.equal(guide?.description.includes("—"), false);
    const page = readFileSync(new URL("../app/guides/[slug]/page.tsx", import.meta.url), "utf8");
    assert.equal(page.includes("guide.quickAnswer"), true);
    assert.equal(page.includes("guide.priceTable"), true);
    assert.equal(page.includes("guideArticleJsonLd"), true);
    assert.equal(page.includes("categoryFaqJsonLd"), true);
    assert.equal(page.includes("buildBreadcrumbJsonLd"), true);
  });

  it("syncs llms-full category membership with live category pages", async () => {
    const vendors = await listPublicVendors();
    const full = buildLlmsFullTxt(vendors);
    const short = buildLlmsTxt(vendors);
    for (const file of [full, short]) {
      assert.equal(file.includes(`(${HOME_PAGE_URL})`), true);
      assert.equal(file.includes("(https://napleslist.com/services)"), true);
      assert.equal(file.includes("(https://napleslist.com/newsletter/1)"), true);
      assert.equal(file.includes("(https://napleslist.com/newsletter/2)"), true);
      assert.match(file, /^Last updated: \d{4}-\d{2}-\d{2}$/m);
      assert.equal(file.includes("—"), false);
      assert.equal(file.includes(`Canonical site: ${HOME_PAGE_URL}`), true);
    }
    assert.equal(catalogLastUpdated(vendors), "2026-12-29");
    for (const category of activeServiceCategories(vendors)) {
      const slug = categoryToSlug(category);
      const live = new Set(
        vendorsInCategory(vendors, category).map(
          (vendor) => `https://napleslist.com/services/${vendor.slug}`,
        ),
      );
      const section = full.split(/\n## /).find((block) =>
        block.includes(`Canonical category: https://napleslist.com/services/category/${slug}`),
      );
      assert.ok(section, category);
      const listed = new Set(
        [...(section ?? "").matchAll(/^- Profile: (\S+)/gm)].map((match) => match[1]!),
      );
      assert.deepEqual([...listed].sort(), [...live].sort(), category);
      if (live.size) {
        assert.equal(
          section?.includes("No public vetted pros are listed in this category yet."),
          false,
          category,
        );
      }
    }
    assert.equal(full.includes("https://napleslist.com/guides/home-watch-cost") || short.includes("https://napleslist.com/guides/home-watch-cost"), true);
    assert.equal(short.includes("https://napleslist.com/services/category/home-watch"), true);
    assert.equal(full.includes("https://napleslist.com/services/category/home-watch"), true);
  });
});

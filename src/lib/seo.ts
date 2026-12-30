import { listCategoryGuides } from "@/data/category-guides";
import { getCategoryPageUpgrade } from "@/data/category-page-upgrades";
import { listPriceIndexAreaPages } from "@/data/price-index-area-pages-v1";
import {
  listNeighborhoods,
  neighborhoodAreaServed,
  type Neighborhood,
} from "@/data/neighborhoods";
import { newsletterIssueUrl } from "@/data/newsletter";
import { publishedNewsletterIssues } from "@/lib/newsletter";
import { pricing } from "@/config/pricing";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorsInCategory,
} from "@/lib/category-slug";
import { HOME_WATCH_CATEGORY, PEST_CONTROL_CATEGORY } from "@/lib/types";
import {
  hoaPartnerPath,
  listApprovedHoaPartners,
  listDraftHoaPartnerPaths,
} from "@/data/hoa-partners";
import { listHomeownerGuides } from "@/lib/guides";
import {
  areaServedFromServiceArea,
  postalAddressJsonLd,
} from "@/lib/postal-address";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import {
  listIndexableRealtorPartners,
  realtorConciergePath,
} from "@/lib/realtor-partners";
import type { NewsletterIssue, Vendor } from "@/lib/types";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";

export const SITE_URL = "https://napleslist.com";
export const CONTENT_BASELINE_DATE = "2026-12-28";
export const HOME_PAGE_TITLE =
  "Naples List | Vetted Naples Home Services & Newsletter";
/**
 * Empty licensed-trade category hubs stay noindex until they have public
 * listings. Sitemap entries must use the same rule so crawlers never see a
 * sitemap URL that the page itself marks noindex.
 */
export function categoryPageShouldNoindex(
  category: string,
  memberCount: number,
): boolean {
  // Roofing stays indexable once published as a founding-seat trade hub, even
  // before dedicated roofing listings land. Pest Control stays empty-noindex.
  return memberCount === 0 && category === PEST_CONTROL_CATEGORY;
}
export const HOME_PAGE_DESCRIPTION =
  "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.";
export const FOR_VENDORS_DESCRIPTION =
  "Founding Preferred is $99/mo, under 2 verified Collier County Google Ads clicks in mold or water damage. Capped category seats and direct homeowner calls.";
export const NEWSLETTER_ISSUE_DESCRIPTION =
  "Issue #1 of the Naples List Wednesday letter: a 5-minute check for dryer vents, shutter tracks, and salt-air stucco, plus Google Ads and DBPR license math.";
export const SITE_LOGO_PATH = "/brand/naples-list-stacked-light.png";
export const HOME_PAGE_URL = `${SITE_URL}/`;

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  "Air Duct & Dryer Vent Cleaning": "Air Duct Cleaning",
  "Mobile Detailing & Ceramic Coating": "Mobile Detailing",
  "Mold Inspection & Remediation": "Mold Remediation",
  "Impact Windows & Doors": "Impact Windows",
  "Stone & Countertops": "Countertops",
  "Lawn & Landscaping": "Landscaping",
  "Water Damage Restoration": "Water Damage",
  "Home Watch": "Home Watch",
};

const CATEGORY_META_DESCRIPTIONS: Record<string, string> = {
  "air-duct-dryer-vent-cleaning":
    "Find vetted air duct and dryer vent cleaning pros in Naples, FL. Compare duct cleaning, dryer vent service, and local cost guidance for Collier County.",
  cleaning:
    "Find vetted house cleaning pros in Naples, FL. Compare residential cleaning services, coverage, and contact details for Collier County homes.",
  electrical:
    "Find vetted electricians serving Naples, FL. Compare residential electrical services, licensing notes, and coverage across Collier County.",
  handyman:
    "Find vetted handyman services in Naples, FL. Compare pros for small repairs, drywall, trim, doors, and home maintenance in Collier County.",
  "hurricane-shutters":
    "Find vetted hurricane shutter companies in Naples, FL. Compare shutter types, motor repair, installation, and Collier County permit notes.",
  hvac: "Find vetted HVAC and AC repair pros in Naples, FL. Compare services, licensing notes, and local AC repair cost guidance for Collier County homes.",
  "impact-windows-doors":
    "Find vetted impact window and door installers in Naples, FL. Compare products, licensing notes, and installed cost guidance for Collier County.",
  "lawn-landscaping":
    "Find vetted lawn care and landscaping pros in Naples, FL. Compare design, maintenance, and irrigation services plus local cost guidance.",
  "mobile-detailing-ceramic-coating":
    "Find vetted mobile detailing and ceramic coating pros in Naples, FL. Compare car, boat, and RV detailing services and local price guidance.",
  "mold-inspection-remediation":
    "Find vetted mold inspection and remediation pros in Naples, FL. Compare 24/7 response, assessment steps, and local cost guidance.",
  "outdoor-lighting":
    "Find vetted outdoor lighting pros in Naples, FL. Compare landscape and patio lighting design and installation for Collier County homes.",
  painting:
    "Find vetted painting contractors in Naples, FL. Compare interior, exterior, and cabinet painting plus local cost guidance for Collier County.",
  pavers:
    "Find vetted paver installers serving Naples, FL. Compare driveway, patio, and pool deck paver installation and repair for Collier County homes.",
  "pest-control":
    "Find vetted pest control and termite pros in Naples, FL. Compare treatment options, WDO inspections, and local cost guidance for Collier County.",
  plumbing:
    "Find vetted plumbers in Naples, FL. Compare plumbing repair, water heater service, licensing notes, and local cost guidance for Collier County.",
  pool: "Find vetted pool service and repair companies in Naples, FL. Compare weekly maintenance, repairs, and renovations plus local cost guidance.",
  remodeling:
    "Find vetted remodeling contractors in Naples, FL. Compare kitchen, bath, and whole-home remodeling pros and licensing notes in Collier County.",
  roofing:
    "Find vetted roofing contractors serving Naples, FL. Compare roof repair, replacement, and hurricane inspection guidance for Collier County homes.",
  "stone-countertops":
    "Find vetted stone and countertop fabricators in Naples, FL. Compare quartz, granite, and marble templating, fabrication, and installation.",
  "tree-services":
    "Find vetted tree service pros in Naples, FL. Compare trimming, removal, stump grinding, and storm prep for Collier County homeowners.",
  "water-damage-restoration":
    "Find vetted water damage restoration pros in Naples, FL. Compare 24/7 extraction, drying, and mitigation plus local cost guidance.",
  "home-watch":
    "Find Naples Home Watch for seasonal homes. Collier County NHWA and bonded hiring checks, storm visits, and local cost guidance.",
};

const DANGLING_META_WORDS = new Set([
  "and",
  "or",
  "the",
  "of",
  "in",
  "with",
  "for",
  "to",
  "since",
  "including",
  "a",
  "an",
]);

export type SitemapEntry = {
  url: string;
  lastModified?: Date | string;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

export function canonicalUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    try {
      const parsed = new URL(path);
      if (parsed.origin === SITE_URL) {
        return canonicalUrl(`${parsed.pathname}${parsed.search}${parsed.hash}`);
      }
      return path;
    } catch {
      return path;
    }
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (normalized === "/" || normalized === "") return HOME_PAGE_URL;
  return `${SITE_URL}${normalized.replace(/\/+$/, "")}`;
}

export function absoluteUrl(path: string): string {
  return canonicalUrl(path);
}

export function isoDateOnly(value: string | null | undefined): string {
  const raw = value?.trim().slice(0, 10) ?? "";
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : CONTENT_BASELINE_DATE;
}

export function latestIsoDate(values: Array<string | null | undefined>): string {
  return values.map(isoDateOnly).sort().at(-1) ?? CONTENT_BASELINE_DATE;
}

export function shortCategoryLabel(category: string): string {
  return SHORT_CATEGORY_LABELS[category] ?? category;
}

function decodeMetaText(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function metaCharCount(value: string): number {
  return [...decodeMetaText(value)].length;
}

export function fitMetaDescription(value: string, max = 160, min = 70): string {
  let text = decodeMetaText(value);
  if (!text) return text;
  if (metaCharCount(text) <= max) {
    if (!/[.!?]$/.test(text) && metaCharCount(`${text}.`) <= max) text = `${text}.`;
    return text;
  }

  const chars = [...text];
  const window = chars.slice(0, max).join("");
  const boundaries = [window.lastIndexOf(". "), window.lastIndexOf("; "), window.lastIndexOf(", ")];
  let cut = Math.max(...boundaries);
  if (cut < min) cut = window.lastIndexOf(" ");
  let trimmed = (cut > 0 ? window.slice(0, cut) : window).replace(/[,:;.\s]+$/, "");

  while (trimmed) {
    const last = trimmed.split(" ").pop()?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
    if (!DANGLING_META_WORDS.has(last)) break;
    const next = trimmed.slice(0, trimmed.lastIndexOf(" ")).trim();
    if (!next) break;
    trimmed = next.replace(/[,:;.\s]+$/, "");
  }

  const opens = (trimmed.match(/\(/g) ?? []).length;
  const closes = (trimmed.match(/\)/g) ?? []).length;
  if (opens > closes) {
    trimmed = trimmed.slice(0, trimmed.lastIndexOf("(")).trim().replace(/[,:;.\s]+$/, "");
  }
  if (!/[.!?]$/.test(trimmed)) trimmed = `${trimmed}.`;
  if (metaCharCount(trimmed) > max) {
    trimmed = [...trimmed].slice(0, max - 1).join("").replace(/[,:;.\s]+$/, "") + ".";
  }
  return trimmed;
}

const VENDOR_PROFILE_SEO: Record<string, { title: string; description: string }> = {
  "water-damage-naples": {
    title: "Water Damage Naples | Restoration in Naples, FL",
    description:
      "Water Damage Naples handles water cleanup, mitigation, extraction, and mold remediation in Naples, FL. Call (239) 429-0953.",
  },
  "hansen-painting-hansen-painting-inc": {
    title: "Hansen Painting Inc. | Naples Painters Since 1987",
    description:
      "Hansen Painting Inc. has served Naples since 1987 with interior, exterior, and cabinet painting in Park Shore, Pelican Bay, Old Naples, and Marco Island.",
  },
};

export function vendorProfileTitle(
  vendor: Pick<Vendor, "slug" | "displayName" | "category">,
): string {
  const override = VENDOR_PROFILE_SEO[vendor.slug]?.title?.trim();
  if (override) return override;
  const name = vendor.displayName.trim();
  const candidates = [
    `${name} | ${vendor.category} in Naples, FL`,
    `${name} | ${shortCategoryLabel(vendor.category)} Naples`,
    `${name} | Naples List`,
  ];
  return candidates.find((title) => metaCharCount(title) <= 60) ?? `${name} | Naples List`;
}

export function vendorProfileDescription(
  vendor: Pick<
    Vendor,
    "slug" | "displayName" | "category" | "blurb" | "serviceArea" | "address"
  >,
): string {
  const override = VENDOR_PROFILE_SEO[vendor.slug]?.description?.trim();
  if (override) return fitMetaDescription(override, 155);
  const name = vendor.displayName.trim();
  let blurb = vendor.blurb.trim();
  const listedPrefix = new RegExp(
    `^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} is listed for .+? in Naples, FL\\.\\s*`,
    "i",
  );
  blurb = blurb.replace(listedPrefix, "").replace(/\s*Service area:\s*.+$/i, "").trim();
  let description = fitMetaDescription(`${name}: ${blurb}`, 155);
  if (metaCharCount(description) < 70) {
    const area = vendor.serviceArea?.trim() || "Naples, FL";
    description = fitMetaDescription(`${name}: ${blurb} Serving ${area}.`, 155);
  }
  return description;
}

export function categoryPageTitle(category: string): string {
  const upgrade = getCategoryPageUpgrade(categoryToSlug(category));
  if (upgrade) return upgrade.title;
  if (category === HOME_WATCH_CATEGORY) {
    return "Naples Home Watch Services | Naples List";
  }
  const full = `${category} in Naples, FL | Naples List`;
  if (metaCharCount(full) <= 60) return full;
  return `${shortCategoryLabel(category)} in Naples, FL | Naples List`;
}

export function categoryPageDescription(category: string): string {
  const slug = categoryToSlug(category);
  const upgrade = getCategoryPageUpgrade(slug);
  if (upgrade) return upgrade.description;
  return (
    CATEGORY_META_DESCRIPTIONS[slug] ??
    fitMetaDescription(
      `Find vetted ${category} pros in Naples, FL. Compare services, licensing notes, and local cost guidance for Collier County homes.`,
    )
  );
}

export function guidePageTitle(guide: { title: string; seoTitle?: string }): string {
  if (guide.seoTitle?.trim()) return guide.seoTitle.trim();
  const branded = `${guide.title} | Naples List`;
  if (metaCharCount(branded) <= 60) return branded;
  return fitMetaDescription(guide.title, 60, 20).replace(/\.$/, "") + " | Naples List";
}

export function categoryPageIntro(category: string): string {
  const upgrade = getCategoryPageUpgrade(categoryToSlug(category));
  if (upgrade) return upgrade.intro;
  if (category === HOME_WATCH_CATEGORY) {
    return "Seasonal Naples homeowners can start here for Home Watch while the house sits empty. Naples List lists vetted Collier County pros after review. No invented companies and no lead auctions.";
  }
  return `Naples homeowners looking for ${category} can start here. Claimed featured memberships sit first when a seat is filled, then vetted public listings. No lead auctions.`;
}

export function neighborhoodPageTitle(name: string): string {
  return `Home Services in ${name}, Naples FL | Naples List`;
}

export function neighborhoodPageDescription(name: string, description: string): string {
  return description.trim() || `Find trusted home services in ${name}, Naples, FL. Naples List keeps a short local directory of vetted public listings and paid featured memberships.`;
}

export function vendorContentDate(
  vendor: Pick<Vendor, "updatedAt">,
): string {
  return isoDateOnly(vendor.updatedAt);
}

export function buildSitemapEntries(
  vendors: Array<
    Pick<Vendor, "slug" | "category" | "updatedAt"> &
      Partial<Pick<Vendor, "displayName" | "blurb" | "listingTier" | "services" | "name">>
  >,
): SitemapEntry[] {
  const guides = listHomeownerGuides();
  const neighborhoods = listNeighborhoods();
  const guideDates = guides.map((guide) => isoDateOnly(guide.dateModified));
  const issueDates = publishedNewsletterIssues().map((issue) => isoDateOnly(issue.isoDate));
  const neighborhoodDates = neighborhoods.map(() => CONTENT_BASELINE_DATE);
  const vendorDates = vendors.map((vendor) => vendorContentDate(vendor));

  const categoryNames = [
    ...activeServiceCategories(vendors),
    ...listCategoryGuides().map((guide) => guide.category),
  ];
  const seenCategorySlugs = new Set<string>();
  const categoryPages = categoryNames.flatMap((category) => {
    const slug = categoryToSlug(category);
    if (!slug || seenCategorySlugs.has(slug)) return [];
    seenCategorySlugs.add(slug);
    const members = vendorsInCategory(
      vendors.map((vendor) => ({
        ...vendor,
        displayName: vendor.displayName ?? vendor.slug,
        blurb: vendor.blurb ?? "",
        listingTier: vendor.listingTier ?? "basic",
      })),
      category,
    );
    if (categoryPageShouldNoindex(category, members.length)) return [];
    const categoryGuide = listCategoryGuides().find((guide) => guide.slug === slug);
    const matchingGuideDates = [
      categoryGuide?.guideSlug,
      ...(categoryGuide?.extraGuideLinks ?? []).map((link) => link.slug),
    ]
      .filter((guideSlug): guideSlug is string => Boolean(guideSlug))
      .map((guideSlug) => guides.find((guide) => guide.slug === guideSlug)?.dateModified);
    return [{
      url: absoluteUrl(`/services/category/${slug}`),
      lastModified: latestIsoDate([
        CONTENT_BASELINE_DATE,
        ...members.map((vendor) => vendorContentDate(vendor)),
        ...matchingGuideDates,
      ]),
      changeFrequency: "daily" as const,
      priority: 0.8,
    }];
  });

  const vendorPages = vendors
    .filter((vendor) => vendor.slug.trim())
    .map((vendor) => ({
      url: absoluteUrl(`/services/${vendor.slug}`),
      lastModified: vendorContentDate(vendor),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const servicesDate = latestIsoDate([
    CONTENT_BASELINE_DATE,
    ...categoryPages.map((entry) => String(entry.lastModified)),
    ...vendorDates,
  ]);
  const guidesDate = latestIsoDate([CONTENT_BASELINE_DATE, ...guideDates]);
  const newsletterDate = latestIsoDate([CONTENT_BASELINE_DATE, ...issueDates]);
  const homeDate = latestIsoDate([
    CONTENT_BASELINE_DATE,
    servicesDate,
    guidesDate,
    newsletterDate,
    ...neighborhoodDates,
  ]);

  const staticPages: SitemapEntry[] = [
    { url: absoluteUrl("/"), lastModified: homeDate, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/services"), lastModified: servicesDate, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/for-vendors"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/newsletter"), lastModified: newsletterDate, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/guides"), lastModified: guidesDate, changeFrequency: "weekly", priority: 0.8 },
    {
      url: absoluteUrl("/neighborhoods"),
      lastModified: latestIsoDate([CONTENT_BASELINE_DATE, ...neighborhoodDates]),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    { url: absoluteUrl("/cheat-sheet"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/price-index"), lastModified: "2026-12-30", changeFrequency: "monthly", priority: 0.8 },
    ...listApprovedHoaPartners().map((partner) => ({
      url: absoluteUrl(hoaPartnerPath(partner.slug)),
      lastModified: CONTENT_BASELINE_DATE,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
    { url: absoluteUrl("/privacy"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl("/terms"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl("/how-we-vet"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/about"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/contact"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/faq"), lastModified: CONTENT_BASELINE_DATE, changeFrequency: "monthly", priority: 0.5 },
  ];

  const guidePages = guides.map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: isoDateOnly(guide.dateModified),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const issuePages = publishedNewsletterIssues().map((issue) => ({
    url: absoluteUrl(`/newsletter/${issue.slug}`),
    lastModified: isoDateOnly(issue.isoDate),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const neighborhoodPages = neighborhoods.map((neighborhood) => ({
    url: absoluteUrl(`/neighborhoods/${neighborhood.slug}`),
    lastModified: CONTENT_BASELINE_DATE,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const priceIndexAreaPages = listPriceIndexAreaPages().map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: "2026-12-30",
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  // Demo / sample partner pages stay out of the sitemap (isDemo partners are filtered).
  const realtorPages = listIndexableRealtorPartners().map((partner) => ({
    url: absoluteUrl(realtorConciergePath(partner.slug)),
    lastModified: CONTENT_BASELINE_DATE,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  return [
    ...staticPages,
    ...guidePages,
    ...issuePages,
    ...neighborhoodPages,
    ...priceIndexAreaPages,
    ...categoryPages,
    ...vendorPages,
    ...realtorPages,
  ];
}

export function catalogLastUpdated(
  vendors: Array<Pick<Vendor, "updatedAt">>,
): string {
  return latestIsoDate([
    CONTENT_BASELINE_DATE,
    ...listHomeownerGuides().map((guide) => guide.dateModified),
    ...publishedNewsletterIssues().map((issue) => issue.isoDate),
    ...vendors.map((vendor) => vendor.updatedAt),
  ]);
}

export const AI_CRAWLER_USER_AGENTS = [
  "OAI-SearchBot",
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
] as const;

export function robotsConfig() {
  const hoaDisallow = listDraftHoaPartnerPaths();
  const publicAccess = {
    allow: "/",
    disallow: ["/admin", "/api/", "/vendor-terms", ...hoaDisallow],
  };
  return {
    rules: [
      { userAgent: "*", ...publicAccess },
      ...AI_CRAWLER_USER_AGENTS.map((userAgent) => ({
        userAgent,
        ...publicAccess,
      })),
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

export function verifiedPublicWebsiteUrl(
  website: string | null | undefined,
): string | null {
  const trimmed = website?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

const FL_LICENSE_CREDENTIAL_NAMES: Record<string, string> = {
  CAC: "Florida Certified Air Conditioning Contractor",
  CFC: "Florida Certified Plumbing Contractor",
  CMC: "Florida Certified Mechanical Contractor",
  CGC: "Florida Certified General Contractor",
  CBC: "Florida Certified Building Contractor",
  CRC: "Florida Certified Residential Contractor",
  CPC: "Florida Certified Pool and Spa Contractor",
  CCC: "Florida Certified Roofing Contractor",
  CUC: "Florida Certified Underground Utility Contractor",
  EC: "Florida Electrical Contractor",
  ER: "Florida Registered Electrical Contractor",
  SCC: "Florida Specialty Structure Contractor",
  MRSA: "Florida Mold Assessor",
  MRSR: "Florida Mold Remediator",
  RG: "Florida Registered Contractor",
  RF: "Florida Registered Plumbing Contractor",
  RP: "Florida Registered Pool Contractor",
  RB: "Florida Registered Building Contractor",
  RA: "Florida Registered Air Conditioning Contractor",
  CF: "Florida Certified Contractor",
  LCC: "Florida Local Contractor Credential",
};

function recordedLicenseNumber(
  vendor: Pick<Vendor, "license">,
): string | null {
  if (!hasRealFlLicense(vendor)) return null;
  const trimmed = vendor.license?.trim();
  return trimmed || null;
}

function floridaLicenseCredentialName(license: string): string {
  const match = license.match(
    /\b(CAC|CFC|CMC|CGC|CBC|CRC|CPC|CCC|SCC|MRSA|MRSR|LCC|CUC|EC|ER|RG|RF|RP|RB|RA|CF)(?=[\s#,]|$|\d)/i,
  );
  const prefix = match?.[1]?.toUpperCase() ?? "";
  return FL_LICENSE_CREDENTIAL_NAMES[prefix] ?? "Florida contractor license";
}

function vendorAreaServed(
  vendor: Pick<Vendor, "slug" | "serviceArea">,
): string[] {
  if (vendor.slug === "terra-garden-solutions") {
    return areaServedFromServiceArea(vendor.serviceArea);
  }
  return ["Naples, FL", "Collier County, FL"];
}

export function localBusinessJsonLd(
  vendor: Pick<
    Vendor,
    | "displayName"
    | "slug"
    | "address"
    | "blurb"
    | "phone"
    | "rating"
    | "reviewCount"
    | "website"
    | "category"
    | "serviceArea"
    | "license"
  >,
) {
  const postal = postalAddressJsonLd(vendor.address, vendor.serviceArea);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: vendor.displayName,
    url: absoluteUrl(`/services/${vendor.slug}`),
    areaServed: vendorAreaServed(vendor),
    address: {
      "@type": "PostalAddress",
      ...postal,
    },
    description: vendor.blurb,
  };
  if (vendor.category?.trim()) {
    data.knowsAbout = vendor.category.trim();
    data.serviceType = vendor.category.trim();
  }
  const website = verifiedPublicWebsiteUrl(vendor.website);
  if (website) data.sameAs = [website];
  if (vendor.phone) data.telephone = vendor.phone;
  const license = recordedLicenseNumber(vendor);
  if (license) {
    data.identifier = {
      "@type": "PropertyValue",
      propertyID: "Florida DBPR license",
      value: license,
    };
    data.hasCredential = {
      "@type": "EducationalOccupationalCredential",
      credentialCategory: "license",
      name: floridaLicenseCredentialName(license),
      identifier: license,
      recognizedBy: {
        "@type": "GovernmentOrganization",
        name: "Florida Department of Business and Professional Regulation",
        url: "https://www.myfloridalicense.com",
      },
    };
  }
  return data;
}

export function servicesCollectionJsonLd(
  categories: string[],
  vendors: Array<Pick<Vendor, "slug" | "displayName">> = [],
) {
  const categoryItems = categories.map((category, index) => ({
    "@type": "ListItem",
    position: index + 1,
    url: absoluteUrl(`/services/category/${categoryToSlug(category)}`),
    name: category,
  }));
  const vendorItems = vendors
    .filter((vendor) => vendor.slug.trim())
    .map((vendor, index) => ({
      "@type": "ListItem",
      position: categories.length + index + 1,
      url: absoluteUrl(`/services/${vendor.slug}`),
      name: vendor.displayName,
    }));
  const itemListElement = [...categoryItems, ...vendorItems];
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Home Services in Naples, FL | Naples List",
    description:
      "Browse vetted Naples home services by trade and neighborhood. Claimed featured memberships sit first when a seat is filled, then public listings.",
    url: absoluteUrl("/services"),
    mainEntity: {
      "@type": "ItemList",
      name: "Naples home-service categories and vetted directory listings",
      numberOfItems: itemListElement.length,
      itemListElement,
    },
  };
}

export function categoryItemListJsonLd(category: string, vendors: Vendor[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${category} in Naples, FL`,
    itemListOrder: "https://schema.org/ItemListOrderAscending",
    numberOfItems: vendors.length,
    itemListElement: vendors.map((vendor, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(`/services/${vendor.slug}`),
      name: vendor.displayName,
    })),
  };
}

export function newsletterArticleJsonLd(issue: NewsletterIssue) {
  const url = newsletterIssueUrl(issue.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: issue.title,
    description: issue.description,
    datePublished: issue.isoDate,
    dateModified: issue.isoDate,
    mainEntityOfPage: url,
    url,
    isPartOf: {
      "@type": "PublicationIssue",
      issueNumber: issue.number,
      datePublished: issue.isoDate,
      isPartOf: {
        "@type": "Periodical",
        name: "Naples List Wednesday Newsletter",
        url: absoluteUrl("/newsletter"),
      },
    },
    author: {
      "@type": "Organization",
      name: "Naples List",
      url: HOME_PAGE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Naples List",
      url: HOME_PAGE_URL,
    },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Naples List",
    url: HOME_PAGE_URL,
    email: PUBLIC_CONTACT_EMAIL,
    description: HOME_PAGE_DESCRIPTION,
    logo: absoluteUrl(SITE_LOGO_PATH),
    areaServed: ["Naples, FL", "Collier County, FL"],
    contactPoint: {
      "@type": "ContactPoint",
      email: PUBLIC_CONTACT_EMAIL,
      contactType: "customer service",
      areaServed: "US",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Naples List",
    url: HOME_PAGE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: "https://napleslist.com/services?q={search_term_string}",
      "query-input": "required name=search_term_string",
    },
  };
}

export function newsletterArchiveJsonLd(
  issues: NewsletterIssue[] = publishedNewsletterIssues(),
) {
  const publisher = {
    "@type": "Organization",
    name: "Naples List",
    url: HOME_PAGE_URL,
  };
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Wednesday Letter Archive | Naples List",
    url: absoluteUrl("/newsletter"),
    description:
      "Archive of the Naples List Wednesday letter for Naples and Collier County homeowners: seasonal house checks, local cost context, and vetted pros.",
    publisher,
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: issues.length,
      itemListElement: [...issues].reverse().map((issue, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: newsletterIssueUrl(issue.slug),
        name: issue.title,
      })),
    },
    about: {
      "@type": "Periodical",
      name: "Naples List Wednesday Newsletter",
      url: absoluteUrl("/newsletter"),
    },
  };
}

export function neighborhoodFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>,
) {
  return categoryFaqJsonLd(faqs);
}

export function neighborhoodsIndexJsonLd(neighborhoods: Neighborhood[]) {
  const description =
    "Home services by Naples area neighborhood: local housing, salt air, flood zone, HOA, and permit notes, plus vetted pros and homeowner cost guides.";
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Naples Neighborhood Home Services | Naples List",
    url: absoluteUrl("/neighborhoods"),
    description,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: neighborhoods.length,
      itemListElement: neighborhoods.map((neighborhood, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/neighborhoods/${neighborhood.slug}`),
        name: neighborhood.name,
      })),
    },
  };
}

export function neighborhoodCollectionJsonLd(
  neighborhood: Pick<Neighborhood, "name" | "slug" | "description" | "title" | "areaServed">,
  vendors: Array<Pick<Vendor, "slug" | "displayName">>,
) {
  const url = absoluteUrl(`/neighborhoods/${neighborhood.slug}`);
  const areaServed = neighborhoodAreaServed(neighborhood as Neighborhood);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: neighborhood.title,
    description: neighborhood.description,
    url,
    about: {
      "@type": "Place",
      name: areaServed,
    },
    areaServed,
    mainEntity: {
      "@type": "ItemList",
      name: `Home services in ${areaServed}`,
      numberOfItems: vendors.length,
      itemListElement: vendors.map((vendor, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/services/${vendor.slug}`),
        name: vendor.displayName,
      })),
    },
  };
}

function visibleSchemaText(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}

export function categoryFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: visibleSchemaText(faq.answer),
      },
    })),
  };
}

export type BreadcrumbCrumb = {
  name: string;
  path: string;
};

export function buildBreadcrumbJsonLd(crumbs: BreadcrumbCrumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function guidesHubJsonLd(
  guides: Array<{ slug: string; title: string; summary: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Naples Homeowner Guides | Naples List",
    description:
      "Local Naples and Collier County homeowner guides covering cost ranges, hurricane prep, snowbird house closing, and hiring checks.",
    url: absoluteUrl("/guides"),
    mainEntity: {
      "@type": "ItemList",
      name: "Naples homeowner guides",
      numberOfItems: guides.length,
      itemListElement: guides.map((guide, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/guides/${guide.slug}`),
        name: guide.title,
      })),
    },
  };
}

export function guideArticleJsonLd(guide: {
  slug: string;
  title: string;
  description: string;
  datePublished: string;
  dateModified: string;
  aboutPlace?: string;
}) {
  const url = absoluteUrl(`/guides/${guide.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.datePublished,
    dateModified: guide.dateModified,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["#quick-answer"],
    },
    mainEntityOfPage: url,
    url,
    ...(guide.aboutPlace
      ? { about: { "@type": "Place", name: guide.aboutPlace } }
      : {}),
    author: {
      "@type": "Organization",
      name: "Naples List",
      url: HOME_PAGE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Naples List",
      url: HOME_PAGE_URL,
    },
  };
}

export function guideHowToJsonLd(guide: {
  slug: string;
  title: string;
  howToSteps: Array<{ name: string; text: string }>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: guide.title,
    url: absoluteUrl(`/guides/${guide.slug}`),
    step: guide.howToSteps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.name,
      text: visibleSchemaText(step.text),
    })),
  };
}

export const FOR_VENDORS_FAQS = [
  {
    question: "How does Founding Preferred compare with Collier County Google Ads clicks?",
    answer:
      "Verified Collier County Google Ads cost per click is $79.04 for mold remediation, $68.42 for water damage restoration, $54.52 for exterior painting, and $49.37 for HVAC. A $99 per month Founding Preferred membership costs less than 2 of those clicks in mold, water damage, or exterior painting, and right around 2 clicks in HVAC.",
  },
  {
    question: "What is the difference between a free listing and Preferred Vendor?",
    answer:
      "A free directory listing can appear on Naples List after editorial review. Preferred Vendor, Founding Preferred, and Exclusive Category Anchor are paid featured memberships for claimed businesses. The gold medallion is not shown on unclaimed listings.",
  },
  {
    question: "How much does Founding Preferred cost?",
    answer:
      "Founding Preferred is $99 per month, locked for 12 months, or $999 per year. The standard Preferred Vendor rate is $149 per month after founding seats fill.",
  },
  {
    question: "How much does an Exclusive Category Anchor cost?",
    answer:
      "Exclusive Category Anchor founding pricing is $349/mo Founding Rate, locked 12 months. The standard Anchor rate is $399 per month. Each trade has one Anchor seat.",
  },
  {
    question: "Does Naples List sell leads or pay-per-click placement?",
    answer:
      "No. Category visibility is capped. Naples List does not run Angi or Thumbtack style lead-bidding wars, and it does not resell the same homeowner to 5 competitors. Homeowner calls and quote requests go straight to the contractor. Paid memberships are flat-rate featured placement for claimed, vetted Naples businesses.",
  },
  {
    question: "What 2027 credibility assets come with a paid membership?",
    answer:
      "After the Founding Partner seal check, claimed members can use the gold medallion for their website, email signatures, proposals, and social profiles, plus a Wednesday Naples homeowner newsletter spotlight.",
  },
] as const;

export function forVendorsServiceJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: "Naples List vendor memberships",
    serviceType: "Local home-service directory placement",
    provider: {
      "@type": "Organization",
      name: "Naples List",
      url: HOME_PAGE_URL,
    },
    areaServed: ["Naples, FL", "Collier County, FL"],
    url: absoluteUrl("/for-vendors"),
    description:
      "Flat-rate featured memberships for vetted Naples home-service businesses. Founding Preferred is $99 per month, which is less than 2 verified Collier County Google Ads clicks in mold remediation at $79.04, water damage restoration at $68.42, or exterior painting at $54.52, and right around 2 clicks in HVAC at $49.37. Category visibility is capped, with direct homeowner calls and quote requests, a Wednesday newsletter spotlight, and the Founding Partner gold medallion after the seal check.",
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Naples List vendor tiers",
      itemListElement: [
        {
          "@type": "Offer",
          name: pricing.basic.name,
          price: "0",
          priceCurrency: "USD",
          description: pricing.basic.summary,
        },
        {
          "@type": "Offer",
          name: "Founding Preferred",
          price: String(pricing.preferred.foundingMonthly),
          priceCurrency: "USD",
          description: pricing.preferred.foundingLabel,
        },
        {
          "@type": "Offer",
          name: pricing.preferred.name,
          price: String(pricing.preferred.monthly),
          priceCurrency: "USD",
          description: pricing.preferred.summary,
        },
        {
          "@type": "Offer",
          name: "Founding Exclusive Category Anchor",
          price: String(pricing.anchor.foundingMonthly),
          priceCurrency: "USD",
          description: pricing.anchor.foundingLabel,
        },
        {
          "@type": "Offer",
          name: pricing.anchor.name,
          price: String(pricing.anchor.monthly),
          priceCurrency: "USD",
          description: pricing.anchor.summary,
        },
        {
          "@type": "Offer",
          name: pricing.newsletterSponsor.name,
          price: String(pricing.newsletterSponsor.monthlyMin),
          priceCurrency: "USD",
          description: pricing.newsletterSponsor.summary,
        },
      ],
    },
  };
}

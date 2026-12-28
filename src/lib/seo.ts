import { listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import { newsletterIssueUrl, newsletterIssues } from "@/data/newsletter";
import { pricing } from "@/config/pricing";
import {
  activeServiceCategories,
  categoryToSlug,
} from "@/lib/category-slug";
import { listHomeownerGuides } from "@/lib/guides";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import type { NewsletterIssue, Vendor } from "@/lib/types";

export const SITE_URL = "https://napleslist.com";
export const HOME_PAGE_TITLE =
  "Naples List | Vetted Naples, FL Home Services & Homeowner Newsletter";
export const HOME_PAGE_DESCRIPTION =
  "Vetted Naples home services and the Wednesday homeowner newsletter. Trusted local pros for the people who keep a house here.";
export const SITE_LOGO_PATH = "/brand/naples-list-stacked-light.png";

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

export function absoluteUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function vendorProfileTitle(vendor: Pick<Vendor, "displayName" | "category">): string {
  return `${vendor.displayName} - ${vendor.category} in Naples, FL | Naples List`;
}

export function vendorProfileDescription(
  vendor: Pick<Vendor, "displayName" | "category" | "blurb" | "serviceArea">,
): string {
  const area = vendor.serviceArea?.trim() || "Naples, FL";
  return `${vendor.displayName} is listed for ${vendor.category} in Naples, FL. ${vendor.blurb} Service area: ${area}.`;
}

export function categoryPageTitle(category: string): string {
  return `Best ${category} in Naples, FL | Naples List`;
}

export function categoryPageDescription(category: string): string {
  return `Find trusted ${category} vendors in Naples, FL. Naples List keeps a short local directory of vetted public listings, with paid Founding Preferred and Exclusive Category Anchor memberships for claimed pros.`;
}

export function categoryPageIntro(category: string): string {
  return `Naples homeowners looking for ${category} can start here. Claimed featured memberships sit first when a seat is filled, then vetted public listings. No lead auctions.`;
}

export function neighborhoodPageTitle(name: string): string {
  return `Trusted Home Services in ${name}, Naples FL | Naples List`;
}

export function neighborhoodPageDescription(name: string, description: string): string {
  return description.trim() || `Find trusted home services in ${name}, Naples, FL. Naples List keeps a short local directory of vetted public listings and paid featured memberships.`;
}

export function buildSitemapEntries(
  vendors: Array<Pick<Vendor, "slug" | "category">>,
): SitemapEntry[] {
  const now = new Date();
  const staticPages: SitemapEntry[] = [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/services"), lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/for-vendors"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/newsletter"), lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/guides"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
  ];

  const guidePages = listHomeownerGuides().map((guide) => ({
    url: absoluteUrl(`/guides/${guide.slug}`),
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const issuePages = newsletterIssues.map((issue) => ({
    url: absoluteUrl(`/newsletter/${issue.slug}`),
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));

  const neighborhoodPages = listNeighborhoods().map((neighborhood) => ({
    url: absoluteUrl(`/neighborhoods/${neighborhood.slug}`),
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const categoryNames = [
    ...activeServiceCategories(vendors),
    ...listCategoryGuides().map((guide) => guide.category),
  ];
  const seenCategorySlugs = new Set<string>();
  const categoryPages = categoryNames.flatMap((category) => {
    const slug = categoryToSlug(category);
    if (!slug || seenCategorySlugs.has(slug)) return [];
    seenCategorySlugs.add(slug);
    return [{
      url: absoluteUrl(`/services/category/${slug}`),
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    }];
  });

  const vendorPages = vendors
    .filter((vendor) => vendor.slug.trim())
    .map((vendor) => ({
      url: absoluteUrl(`/services/${vendor.slug}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  return [...staticPages, ...guidePages, ...issuePages, ...neighborhoodPages, ...categoryPages, ...vendorPages];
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
  const publicAccess = {
    allow: "/",
    disallow: ["/admin", "/api/"],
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
  >,
) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: vendor.displayName,
    url: absoluteUrl(`/services/${vendor.slug}`),
    areaServed: ["Naples, FL", "Collier County, FL"],
    address: {
      "@type": "PostalAddress",
      addressLocality: "Naples",
      addressRegion: "FL",
      addressCountry: "US",
      ...(vendor.address ? { streetAddress: vendor.address } : {}),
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
  if (
    typeof vendor.rating === "number" &&
    typeof vendor.reviewCount === "number" &&
    vendor.reviewCount > 0
  ) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: vendor.rating,
      reviewCount: vendor.reviewCount,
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
    author: {
      "@type": "Organization",
      name: "Naples List",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Naples List",
      url: SITE_URL,
    },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Naples List",
    url: SITE_URL,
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
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction",
      target: "https://napleslist.com/services?q={search_term_string}",
      "query-input": "required name=search_term_string",
    },
  };
}

export function newsletterArchiveJsonLd(
  issues: NewsletterIssue[] = newsletterIssues,
) {
  const publisher = {
    "@type": "Organization",
    name: "Naples List",
    url: SITE_URL,
  };
  const issueParts = issues.map((issue) => ({
    "@type": "PublicationIssue",
    issueNumber: issue.number,
    name: issue.title,
    headline: issue.title,
    url: newsletterIssueUrl(issue.slug),
    datePublished: issue.isoDate,
  }));

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Wednesday Newsletter | Naples List",
        description:
          "The Wednesday homeowner letter for Naples and Collier County. Seasonal house checks, local trade context, and the current issue archive.",
        url: absoluteUrl("/newsletter"),
        publisher,
        mainEntity: {
          "@type": "Periodical",
          name: "Naples List Wednesday Newsletter",
          publisher,
          hasPart: issueParts,
        },
      },
      {
        "@type": "Periodical",
        name: "Naples List Wednesday Newsletter",
        url: absoluteUrl("/newsletter"),
        publisher,
        hasPart: issueParts,
      },
    ],
  };
}

export function neighborhoodFaqJsonLd(
  faqs: Array<{ question: string; answer: string }>,
) {
  return categoryFaqJsonLd(faqs);
}

export function neighborhoodCollectionJsonLd(
  neighborhood: { name: string; slug: string; description: string },
  vendors: Array<Pick<Vendor, "slug" | "displayName">>,
) {
  const url = absoluteUrl(`/neighborhoods/${neighborhood.slug}`);
  const areaServed = `${neighborhood.name}, Naples, FL`;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: neighborhoodPageTitle(neighborhood.name),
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
        text: faq.answer,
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
}) {
  const url = absoluteUrl(`/guides/${guide.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.datePublished,
    dateModified: guide.dateModified,
    mainEntityOfPage: url,
    url,
    author: {
      "@type": "Organization",
      name: "Naples List",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Naples List",
      url: SITE_URL,
    },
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
      "A free vetted directory listing can appear on Naples List after editorial review. Preferred Vendor, Founding Preferred, and Exclusive Category Anchor are paid featured memberships for claimed businesses. The 2027 Preferred and Founding Vendor seals are not shown on unclaimed listings.",
  },
  {
    question: "How much does Founding Preferred cost?",
    answer:
      "Founding Preferred is $99 per month, locked for 12 months, or $999 per year. The standard Preferred Vendor rate is $149 per month after founding seats fill.",
  },
  {
    question: "How much does an Exclusive Category Anchor cost?",
    answer:
      "The founding Exclusive Category Anchor rate is $349 per month. The standard Anchor rate is $399 per month. Each trade has one Anchor seat.",
  },
  {
    question: "Does Naples List sell leads or pay-per-click placement?",
    answer:
      "No. Category visibility is capped. Naples List does not run Angi or Thumbtack style lead-bidding wars, and it does not resell the same homeowner to 5 competitors. Homeowner calls and quote requests go straight to the contractor. Paid memberships are flat-rate featured placement for claimed, vetted Naples businesses.",
  },
  {
    question: "What 2027 credibility assets come with a paid membership?",
    answer:
      "Claimed Founding and Preferred members receive transparent 2027 Founding Vendor or Preferred Vendor seals for their website, email signatures, proposals, and social profiles, plus a Wednesday Naples homeowner newsletter spotlight.",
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
      url: SITE_URL,
    },
    areaServed: ["Naples, FL", "Collier County, FL"],
    url: absoluteUrl("/for-vendors"),
    description:
      "Flat-rate featured memberships for vetted Naples home-service businesses. Founding Preferred is $99 per month, which is less than 2 verified Collier County Google Ads clicks in mold remediation at $79.04, water damage restoration at $68.42, or exterior painting at $54.52, and right around 2 clicks in HVAC at $49.37. Category visibility is capped, with direct homeowner calls and quote requests, a Wednesday newsletter spotlight, and 2027 Founding Vendor and Preferred Vendor seals.",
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

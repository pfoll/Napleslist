import { listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import { newsletterIssueUrl, newsletterIssues } from "@/data/newsletter";
import {
  activeServiceCategories,
  categoryToSlug,
} from "@/lib/category-slug";
import type { NewsletterIssue, Vendor } from "@/lib/types";

export const SITE_URL = "https://napleslist.com";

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
  return `Find trusted ${category} vendors in Naples, FL. Naples List keeps a short local directory with Category Anchors, Preferred Vendors, and public listings.`;
}

export function categoryPageIntro(category: string): string {
  return `Naples homeowners looking for ${category} can start here. Category Anchors sit first, then Preferred Vendors, then the rest of the public list. No lead auctions.`;
}

export function neighborhoodPageTitle(name: string): string {
  return `Trusted Home Services in ${name}, Naples FL | Naples List`;
}

export function neighborhoodPageDescription(name: string, description: string): string {
  return description.trim() || `Find trusted home services in ${name}, Naples, FL. Naples List keeps a short local directory of Category Anchors, Preferred Vendors, and public listings.`;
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
  ];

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

  return [...staticPages, ...issuePages, ...neighborhoodPages, ...categoryPages, ...vendorPages];
}

export function robotsConfig() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

export function localBusinessJsonLd(
  vendor: Pick<
    Vendor,
    "displayName" | "slug" | "address" | "blurb" | "phone" | "rating" | "reviewCount"
  >,
) {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: vendor.displayName,
    url: absoluteUrl(`/services/${vendor.slug}`),
    areaServed: "Naples, FL",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Naples",
      addressRegion: "FL",
      addressCountry: "US",
      ...(vendor.address ? { streetAddress: vendor.address } : {}),
    },
    description: vendor.blurb,
  };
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

import { listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import {
  activeServiceCategories,
  categoryToSlug,
} from "@/lib/category-slug";
import { listHomeownerGuides } from "@/lib/guides";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import { absoluteUrl, SITE_URL, verifiedPublicWebsiteUrl } from "@/lib/seo";
import {
  hasRealFlLicense,
  stripEmDashes,
  type PublicVendor,
} from "@/lib/vendor-sanitize";

export const LLMS_PAGE_TITLE = "Naples List";
export const LLMS_SUMMARY =
  "Vetted home services directory and Wednesday homeowner newsletter for Naples and Collier County, Florida.";

export const LLMS_TEXT_HEADERS = {
  "Content-Type": "text/plain; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
} as const;

function cleanCopy(value: string): string {
  return stripEmDashes(value).replace(/&mdash;/gi, ", ").replace(/\s+/g, " ").trim();
}

function published(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || /^not published$/i.test(trimmed)) return null;
  return cleanCopy(trimmed);
}

export function publicLlmsCategories(
  vendors: Array<Pick<PublicVendor, "category">>,
): string[] {
  const names = [
    ...activeServiceCategories(vendors),
    ...listCategoryGuides().map((guide) => guide.category),
  ];
  const seen = new Set<string>();
  const categories: string[] = [];
  for (const category of names) {
    const trimmed = category.trim();
    const slug = categoryToSlug(trimmed);
    if (!trimmed || !slug || seen.has(slug)) continue;
    seen.add(slug);
    categories.push(trimmed);
  }
  return categories;
}

export function llmsTextResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: LLMS_TEXT_HEADERS,
  });
}

export function buildLlmsTxt(
  vendors: Array<Pick<PublicVendor, "category">>,
): string {
  const categories = publicLlmsCategories(vendors);
  const neighborhoods = listNeighborhoods();
  const guides = listHomeownerGuides();

  const lines = [
    `# ${LLMS_PAGE_TITLE}`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    "## What Naples List Is & Vetting Standard",
    "",
    "Naples List is a 100% home services directory with a local Collier County focus. Homeowners request direct quotes and calls with listed pros. Naples List does not resell pay-per-click leads. Public contact: " +
      PUBLIC_CONTACT_EMAIL +
      ".",
    "",
    "## Service categories",
    "",
    ...categories.map((category) => {
      const slug = categoryToSlug(category);
      return `- [${cleanCopy(category)}](${absoluteUrl(`/services/category/${slug}`)})`;
    }),
    "",
    "## Neighborhood hubs",
    "",
    ...neighborhoods.map(
      (neighborhood) =>
        `- [${cleanCopy(neighborhood.name)}](${absoluteUrl(`/neighborhoods/${neighborhood.slug}`)})`,
    ),
    "",
    "## Homeowner guides",
    "",
    `- [Naples homeowner guides](${absoluteUrl("/guides")})`,
    ...guides.map(
      (guide) =>
        `- [${cleanCopy(guide.title)}](${absoluteUrl(`/guides/${guide.slug}`)})`,
    ),
    "",
    "## More",
    "",
    `- [For vendors](${absoluteUrl("/for-vendors")})`,
    `- [Wednesday newsletter](${absoluteUrl("/newsletter")})`,
    `- [Full public directory](${absoluteUrl("/llms-full.txt")})`,
    "",
    `Canonical site: ${SITE_URL}`,
    "",
  ];

  return cleanCopyDocument(lines.join("\n"));
}

function vendorServiceArea(vendor: PublicVendor): string {
  return published(vendor.serviceArea) ?? "Naples, FL";
}

function vendorLicense(vendor: PublicVendor): string | null {
  if (!hasRealFlLicense(vendor)) return null;
  return published(vendor.license);
}

export function buildLlmsFullTxt(vendors: PublicVendor[]): string {
  const categories = publicLlmsCategories(vendors);
  const grouped = new Map<string, PublicVendor[]>();
  for (const category of categories) {
    grouped.set(categoryToSlug(category), []);
  }

  const sortedVendors = [...vendors]
    .filter((vendor) => vendor.slug.trim())
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  for (const vendor of sortedVendors) {
    const slug = categoryToSlug(vendor.category);
    const bucket = grouped.get(slug);
    if (bucket) {
      bucket.push(vendor);
      continue;
    }
    grouped.set(slug, [vendor]);
    categories.push(vendor.category);
  }

  const lines = [
    `# ${LLMS_PAGE_TITLE} Full Directory`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    "This file lists every active public Naples List category and every sanitized public vetted pro.",
    "",
    `Public contact: ${PUBLIC_CONTACT_EMAIL}`,
    `Canonical site: ${SITE_URL}`,
    `Short index: ${absoluteUrl("/llms.txt")}`,
    "",
  ];

  for (const category of categories) {
    const slug = categoryToSlug(category);
    const members = grouped.get(slug) ?? [];
    lines.push(`## ${cleanCopy(category)}`);
    lines.push("");
    lines.push(`Canonical category: ${absoluteUrl(`/services/category/${slug}`)}`);
    lines.push("");
    if (!members.length) {
      lines.push("No public vetted pros are listed in this category yet.");
      lines.push("");
      continue;
    }
    for (const vendor of members) {
      const phone = published(vendor.phone);
      const website = verifiedPublicWebsiteUrl(vendor.website);
      const license = vendorLicense(vendor);
      const description = published(vendor.blurb) ?? `${vendor.displayName} serves Naples, FL.`;
      lines.push(`### ${cleanCopy(vendor.displayName)}`);
      lines.push("");
      lines.push(`- Business name: ${cleanCopy(vendor.displayName)}`);
      lines.push(`- Category: ${cleanCopy(vendor.category)}`);
      lines.push(`- Neighborhood or service area: ${vendorServiceArea(vendor)}`);
      if (phone) lines.push(`- Phone: ${phone}`);
      if (website) lines.push(`- Website: ${website}`);
      lines.push(`- Description: ${description}`);
      if (license) lines.push(`- FL license: ${license}`);
      lines.push(`- Profile: ${absoluteUrl(`/services/${vendor.slug}`)}`);
      lines.push("");
    }
  }

  return cleanCopyDocument(lines.join("\n"));
}

function cleanCopyDocument(value: string): string {
  return stripEmDashes(value).replace(/&mdash;/gi, ", ");
}

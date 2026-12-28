import { listCategoryGuides } from "@/data/category-guides";
import { listNeighborhoods } from "@/data/neighborhoods";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorBelongsToCategory,
  vendorsInCategory,
} from "@/lib/category-slug";
import { listHomeownerGuides } from "@/lib/guides";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import {
  absoluteUrl,
  catalogLastUpdated,
  HOME_PAGE_URL,
  verifiedPublicWebsiteUrl,
} from "@/lib/seo";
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

export function llmsTextResponse(body: string, lastUpdated?: string): Response {
  const headers: Record<string, string> = { ...LLMS_TEXT_HEADERS };
  if (lastUpdated) {
    headers["Last-Modified"] = new Date(`${lastUpdated}T00:00:00.000Z`).toUTCString();
  }
  return new Response(body, {
    status: 200,
    headers,
  });
}

function startHereLines(): string[] {
  return [
    "## Start here",
    "",
    `- [Naples List home](${HOME_PAGE_URL})`,
    `- [Home services](${absoluteUrl("/services")})`,
    `- [Wednesday newsletter](${absoluteUrl("/newsletter")})`,
    `- [Issue #1](${absoluteUrl("/newsletter/1")})`,
    `- [Issue #2](${absoluteUrl("/newsletter/2")})`,
    "",
  ];
}

export function buildLlmsTxt(
  vendors: Array<Pick<PublicVendor, "category" | "updatedAt">>,
): string {
  const categories = publicLlmsCategories(vendors);
  const neighborhoods = listNeighborhoods();
  const guides = listHomeownerGuides();
  const lastUpdated = catalogLastUpdated(vendors);

  const lines = [
    `# ${LLMS_PAGE_TITLE}`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    `Last updated: ${lastUpdated}`,
    "",
    ...startHereLines(),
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
    `- [Issue #1](${absoluteUrl("/newsletter/1")})`,
    `- [Issue #2](${absoluteUrl("/newsletter/2")})`,
    `- [Full public directory](${absoluteUrl("/llms-full.txt")})`,
    "",
    `Canonical site: ${HOME_PAGE_URL}`,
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

function vendorCategoryLabel(vendor: PublicVendor, categories: string[]): string {
  const memberships = [
    vendor.category,
    ...categories.filter(
      (category) =>
        category !== vendor.category && vendorBelongsToCategory(vendor, category),
    ),
  ];
  return memberships.join(", ");
}

export function buildLlmsFullTxt(vendors: PublicVendor[]): string {
  const categories = publicLlmsCategories(vendors);
  const lastUpdated = catalogLastUpdated(vendors);

  const lines = [
    `# ${LLMS_PAGE_TITLE} Full Directory`,
    "",
    `> ${LLMS_SUMMARY}`,
    "",
    `Last updated: ${lastUpdated}`,
    "",
    "This file lists every active public Naples List category and every sanitized public vetted pro.",
    "",
    `Public contact: ${PUBLIC_CONTACT_EMAIL}`,
    `Canonical site: ${HOME_PAGE_URL}`,
    `Short index: ${absoluteUrl("/llms.txt")}`,
    "",
    ...startHereLines(),
  ];

  for (const category of categories) {
    const slug = categoryToSlug(category);
    const members = vendorsInCategory(vendors, category);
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
      lines.push(`- Category: ${cleanCopy(vendorCategoryLabel(vendor, categories))}`);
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

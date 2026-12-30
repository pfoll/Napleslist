import {
  listCrossLinkNeighborhoods,
  type Neighborhood,
} from "@/data/neighborhoods";
import { categoryToSlug, vendorBelongsToCategory } from "@/lib/category-slug";
import {
  vendorAreaHaystack,
  vendorMentionsNeighborhood,
} from "@/lib/neighborhood-match";
import { categoryPageShouldNoindex } from "@/lib/seo";
import type { Vendor } from "@/lib/types";

export type HubLink = {
  href: string;
  label: string;
};

/** Extra service-area phrases that map to a neighborhood hub. */
const NEIGHBORHOOD_ALIASES: Record<string, string[]> = {
  "golden-gate-estates": ["golden gate"],
  "marco-island": ["marco island"],
  "east-naples": ["east naples"],
  "north-naples": ["north naples"],
  "old-naples": ["old naples"],
  "pelican-bay": ["pelican bay"],
  "park-shore": ["park shore"],
  "port-royal": ["port royal"],
  "briarwood": ["briarwood"],
};

function aliasMentionsNeighborhood(
  vendor: Pick<Vendor, "displayName" | "name" | "serviceArea" | "address" | "blurb">,
  neighborhood: Neighborhood,
): boolean {
  const haystack = vendorAreaHaystack(vendor);
  const aliases = NEIGHBORHOOD_ALIASES[neighborhood.slug] ?? [];
  return aliases.some((alias) => haystack.includes(alias));
}

export function vendorMentionsNeighborhoodHub(
  vendor: Pick<Vendor, "displayName" | "name" | "serviceArea" | "address" | "blurb">,
  neighborhood: Neighborhood,
): boolean {
  return (
    vendorMentionsNeighborhood(vendor, neighborhood.name) ||
    aliasMentionsNeighborhood(vendor, neighborhood)
  );
}

/**
 * Neighborhood hubs a listing should link to from its service area.
 * Prefer explicit area mentions; fall back to hubs that prioritize the trade.
 */
export function neighborhoodsForVendor(vendor: Vendor): Neighborhood[] {
  const hubs = listCrossLinkNeighborhoods();
  const mentioned = hubs.filter((hub) =>
    vendorMentionsNeighborhoodHub(vendor, hub),
  );
  if (mentioned.length) return mentioned;

  const byTrade = hubs.filter((hub) =>
    hub.priorityCategories.some(
      (category) =>
        vendorBelongsToCategory(vendor, category) ||
        categoryToSlug(vendor.category) === categoryToSlug(category),
    ),
  );
  if (byTrade.length) return byTrade;

  // Last resort so every public listing has a neighborhood hub link.
  return hubs.slice(0, 1);
}

export function tradeHubLinkForVendor(vendor: Vendor): HubLink | null {
  const href = `/services/category/${categoryToSlug(vendor.category)}`;
  return {
    href,
    label: `${vendor.category} pros in Naples`,
  };
}

export function neighborhoodHubLinksForVendor(vendor: Vendor): HubLink[] {
  return neighborhoodsForVendor(vendor).map((hub) => ({
    href: `/neighborhoods/${hub.slug}`,
    label: `${hub.name} home services`,
  }));
}

export function listingInternalLinks(vendor: Vendor): {
  trade: HubLink;
  neighborhoods: HubLink[];
} {
  const trade = tradeHubLinkForVendor(vendor);
  if (!trade) {
    throw new Error(`Missing trade hub for ${vendor.slug}`);
  }
  return {
    trade,
    neighborhoods: neighborhoodHubLinksForVendor(vendor),
  };
}

/**
 * Neighborhood hubs shown on a trade category page.
 * Only hubs that prioritize the trade, so we never invent empty relationships.
 */
export function neighborhoodsForCategory(category: string): Neighborhood[] {
  const slug = categoryToSlug(category);
  return listCrossLinkNeighborhoods().filter((hub) =>
    hub.priorityCategories.some(
      (item) => categoryToSlug(item) === slug,
    ),
  );
}

export function categoryNeighborhoodHubLinks(category: string): HubLink[] {
  return neighborhoodsForCategory(category).map((hub) => ({
    href: `/neighborhoods/${hub.slug}`,
    label: `${hub.name} home services`,
  }));
}

/**
 * Trades a neighborhood hub should link to: priority categories that are
 * public (not noindex empty hubs).
 */
export function indexableTradeLinksForNeighborhood(
  neighborhood: Neighborhood,
  categoryMemberCounts: Map<string, number>,
): HubLink[] {
  const links: HubLink[] = [];
  const seen = new Set<string>();
  for (const category of neighborhood.priorityCategories) {
    const slug = categoryToSlug(category);
    if (seen.has(slug)) continue;
    seen.add(slug);
    const count = categoryMemberCounts.get(slug) ?? 0;
    if (categoryPageShouldNoindex(category, count)) continue;
    links.push({
      href: `/services/category/${slug}`,
      label: `${category} in ${neighborhood.name}`,
    });
  }
  return links;
}

export function listingHref(vendor: Pick<Vendor, "slug">): string {
  return `/services/${vendor.slug}`;
}

export function listingLinkLabel(vendor: Pick<Vendor, "displayName" | "category">): string {
  return `${vendor.displayName} (${vendor.category})`;
}

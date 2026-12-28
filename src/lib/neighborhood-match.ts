import {
  getNeighborhood,
  type Neighborhood,
  type NeighborhoodSlug,
} from "@/data/neighborhoods";
import { categoryToSlug } from "@/lib/category-slug";
import { vendorServesNaplesWide } from "@/lib/search";
import type { Vendor } from "@/lib/types";

const TIER_RANK = { anchor: 0, preferred: 1, basic: 2 } as const;
const MIN_SLICE = 8;
const MAX_SLICE = 12;

export function vendorAreaHaystack(
  vendor: Pick<Vendor, "displayName" | "name" | "serviceArea" | "address" | "blurb">,
): string {
  return [
    vendor.displayName,
    vendor.name,
    vendor.serviceArea ?? "",
    vendor.address ?? "",
    vendor.blurb,
  ]
    .join(" ")
    .toLowerCase();
}

export function vendorMentionsNeighborhood(
  vendor: Pick<Vendor, "displayName" | "name" | "serviceArea" | "address" | "blurb">,
  neighborhoodName: string,
): boolean {
  const needle = neighborhoodName.trim().toLowerCase();
  if (!needle) return false;
  return vendorAreaHaystack(vendor).includes(needle);
}

export function vendorServesNeighborhood(
  vendor: Vendor,
  neighborhoodName: string,
): boolean {
  if (vendorMentionsNeighborhood(vendor, neighborhoodName)) return true;
  return vendorServesNaplesWide(vendor);
}

export function vendorsServingNeighborhood<T extends Vendor>(
  vendors: T[],
  neighborhoodName: string,
): T[] {
  return vendors
    .filter((vendor) => vendorServesNeighborhood(vendor, neighborhoodName))
    .sort(
      (a, b) =>
        TIER_RANK[a.listingTier] - TIER_RANK[b.listingTier] ||
        a.displayName.localeCompare(b.displayName),
    );
}

function resolveNeighborhood(
  neighborhood: Neighborhood | NeighborhoodSlug | string,
): Neighborhood | undefined {
  if (typeof neighborhood === "string") return getNeighborhood(neighborhood);
  return neighborhood;
}

function clampSliceLimit(limit: number): number {
  if (!Number.isFinite(limit)) return 10;
  return Math.min(MAX_SLICE, Math.max(MIN_SLICE, Math.round(limit)));
}

function neighborhoodSalt(slug: string, vendorSlug: string): number {
  const input = `${slug}:${vendorSlug}`;
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function compareNeighborhoodVendors<T extends Vendor>(
  a: T,
  b: T,
  neighborhood: Neighborhood,
): number {
  const mentionDelta =
    Number(vendorMentionsNeighborhood(b, neighborhood.name)) -
    Number(vendorMentionsNeighborhood(a, neighborhood.name));
  if (mentionDelta) return mentionDelta;
  const tierDelta = TIER_RANK[a.listingTier] - TIER_RANK[b.listingTier];
  if (tierDelta) return tierDelta;
  const ratingDelta = (b.rating ?? 0) - (a.rating ?? 0);
  if (ratingDelta) return ratingDelta;
  const reviewDelta = (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
  if (reviewDelta) return reviewDelta;
  const saltDelta =
    neighborhoodSalt(neighborhood.slug, a.slug) -
    neighborhoodSalt(neighborhood.slug, b.slug);
  if (saltDelta) return saltDelta;
  return a.displayName.localeCompare(b.displayName);
}

function vendorMatchesCategory(vendor: Pick<Vendor, "category">, category: string): boolean {
  return categoryToSlug(vendor.category) === categoryToSlug(category);
}

export function selectNeighborhoodVendors<T extends Vendor>(
  vendors: T[],
  neighborhood: Neighborhood | NeighborhoodSlug | string,
  limit = 10,
): T[] {
  const hub = resolveNeighborhood(neighborhood);
  if (!hub) return [];

  const cap = clampSliceLimit(limit);
  const pool = vendorsServingNeighborhood(vendors, hub.name);
  if (pool.length <= cap && pool.length < MIN_SLICE) {
    return pool;
  }

  const selected: T[] = [];
  const used = new Set<string>();
  const buckets = hub.priorityCategories.map((category) =>
    pool
      .filter((vendor) => vendorMatchesCategory(vendor, category))
      .sort((a, b) => compareNeighborhoodVendors(a, b, hub)),
  );

  let progressed = true;
  while (selected.length < cap && progressed) {
    progressed = false;
    for (const bucket of buckets) {
      const next = bucket.find((vendor) => !used.has(vendor.id));
      if (!next) continue;
      selected.push(next);
      used.add(next.id);
      progressed = true;
      if (selected.length >= cap) break;
    }
  }

  if (selected.length < cap) {
    const remainder = pool
      .filter((vendor) => !used.has(vendor.id))
      .sort((a, b) => compareNeighborhoodVendors(a, b, hub));
    for (const vendor of remainder) {
      selected.push(vendor);
      used.add(vendor.id);
      if (selected.length >= cap) break;
    }
  }

  return selected.sort((a, b) => compareNeighborhoodVendors(a, b, hub));
}

import {
  getNeighborhood,
  listNeighborhoods,
  type Neighborhood,
  type NeighborhoodSlug,
} from "@/data/neighborhoods";
import { categoryToSlug, vendorBelongsToCategory } from "@/lib/category-slug";
import { vendorServesNaplesWide } from "@/lib/search";
import { isPaidFeaturedVendor } from "@/lib/vendor-placement";
import type { Vendor } from "@/lib/types";

const TIER_RANK = { anchor: 0, preferred: 1, basic: 2 } as const;
const MIN_SLICE = 8;
const MAX_SLICE = 12;
const MAX_PAIRWISE_OVERLAP = 4;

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
        publicTierRank(a) - publicTierRank(b) ||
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

function publicTierRank(vendor: Pick<Vendor, "claimed" | "listingTier" | "preferred">): number {
  if (!isPaidFeaturedVendor(vendor)) return TIER_RANK.basic;
  return TIER_RANK[vendor.listingTier];
}

function vendorMatchesCategory(
  vendor: Pick<Vendor, "category" | "displayName" | "blurb"> & {
    services?: string[];
    name?: string;
  },
  category: string,
): boolean {
  return (
    vendorBelongsToCategory(vendor, category) ||
    categoryToSlug(vendor.category) === categoryToSlug(category)
  );
}

function neighborhoodScore<T extends Vendor>(vendor: T, neighborhood: Neighborhood): number {
  let score = 0;
  if (vendorMentionsNeighborhood(vendor, neighborhood.name)) score += 1000;
  const paidRank = publicTierRank(vendor);
  if (paidRank === 0) score += 400;
  else if (paidRank === 1) score += 220;
  const categoryIndex = neighborhood.priorityCategories.findIndex((category) =>
    vendorMatchesCategory(vendor, category),
  );
  if (categoryIndex >= 0) score += 90 - categoryIndex * 8;
  score += (vendor.rating ?? 0) * 6;
  score += Math.min(vendor.reviewCount ?? 0, 40) / 8;
  score += (neighborhoodSalt(neighborhood.slug, vendor.slug) % 17) / 17;
  return score;
}

function overlapCount(left: Set<string>, right: Set<string>): number {
  let shared = 0;
  for (const slug of left) {
    if (right.has(slug)) shared += 1;
  }
  return shared;
}

function assignNeighborhoodSlices<T extends Vendor>(
  vendors: T[],
  limit: number,
): Map<string, T[]> {
  const hubs = listNeighborhoods();
  const cap = clampSliceLimit(limit);
  const selected = new Map<string, T[]>();
  const selectedSlugs = new Map<string, Set<string>>();
  const usage = new Map<string, number>();

  for (const hub of hubs) {
    selected.set(hub.slug, []);
    selectedSlugs.set(hub.slug, new Set());
  }

  const pools = new Map(
    hubs.map((hub) => [hub.slug, vendorsServingNeighborhood(vendors, hub.name)]),
  );

  const wouldExceedOverlap = (hubSlug: string, vendorSlug: string): boolean => {
    for (const other of hubs) {
      if (other.slug === hubSlug) continue;
      const otherSet = selectedSlugs.get(other.slug)!;
      if (!otherSet.has(vendorSlug)) continue;
      const current = selectedSlugs.get(hubSlug)!;
      if (overlapCount(current, otherSet) + 1 > MAX_PAIRWISE_OVERLAP) {
        return true;
      }
    }
    return false;
  };

  for (let round = 0; round < cap; round += 1) {
    for (const hub of hubs) {
      const slice = selected.get(hub.slug)!;
      if (slice.length >= cap) continue;
      const taken = selectedSlugs.get(hub.slug)!;
      const pool = pools.get(hub.slug) ?? [];
      const ranked = pool
        .filter((vendor) => !taken.has(vendor.slug))
        .map((vendor) => {
          const used = usage.get(vendor.slug) ?? 0;
          const overlapPenalty = wouldExceedOverlap(hub.slug, vendor.slug) ? 5000 : 0;
          return {
            vendor,
            score:
              neighborhoodScore(vendor, hub) -
              used * 140 -
              overlapPenalty,
          };
        })
        .sort(
          (a, b) =>
            b.score - a.score || a.vendor.displayName.localeCompare(b.vendor.displayName),
        );
      const next =
        ranked.find((item) => !wouldExceedOverlap(hub.slug, item.vendor.slug)) ??
        ranked[0];
      if (!next) continue;
      slice.push(next.vendor);
      taken.add(next.vendor.slug);
      usage.set(next.vendor.slug, (usage.get(next.vendor.slug) ?? 0) + 1);
    }
  }

  const repair = (): boolean => {
    for (let i = 0; i < hubs.length; i += 1) {
      for (let j = i + 1; j < hubs.length; j += 1) {
        const left = hubs[i]!;
        const right = hubs[j]!;
        const leftSet = selectedSlugs.get(left.slug)!;
        const rightSet = selectedSlugs.get(right.slug)!;
        if (overlapCount(leftSet, rightSet) <= MAX_PAIRWISE_OVERLAP) continue;
        const shared = [...leftSet].filter((slug) => rightSet.has(slug));
        for (const sharedSlug of shared) {
          for (const hub of [left, right]) {
            const other = hub.slug === left.slug ? right : left;
            const slice = selected.get(hub.slug)!;
            const taken = selectedSlugs.get(hub.slug)!;
            const otherSet = selectedSlugs.get(other.slug)!;
            const replacement = (pools.get(hub.slug) ?? []).find((vendor) => {
              if (taken.has(vendor.slug) || otherSet.has(vendor.slug)) return false;
              const nextSet = new Set(taken);
              nextSet.delete(sharedSlug);
              nextSet.add(vendor.slug);
              return hubs.every((candidate) => {
                if (candidate.slug === hub.slug) return true;
                return (
                  overlapCount(nextSet, selectedSlugs.get(candidate.slug)!) <=
                  MAX_PAIRWISE_OVERLAP
                );
              });
            });
            if (!replacement) continue;
            const index = slice.findIndex((vendor) => vendor.slug === sharedSlug);
            if (index < 0) continue;
            slice[index] = replacement;
            taken.delete(sharedSlug);
            taken.add(replacement.slug);
            usage.set(sharedSlug, Math.max(0, (usage.get(sharedSlug) ?? 1) - 1));
            usage.set(replacement.slug, (usage.get(replacement.slug) ?? 0) + 1);
            return true;
          }
        }
      }
    }
    return false;
  };

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (!repair()) break;
  }

  for (const hub of hubs) {
    const slice = selected.get(hub.slug)!;
    slice.sort(
      (a, b) =>
        neighborhoodScore(b, hub) - neighborhoodScore(a, hub) ||
        a.displayName.localeCompare(b.displayName),
    );
  }

  return selected;
}

export function neighborhoodCategoryFallback<T extends Vendor>(
  vendors: T[],
  neighborhood: Neighborhood | NeighborhoodSlug | string,
  selected: T[],
): boolean {
  const hub = resolveNeighborhood(neighborhood);
  if (!hub || !selected.length) return false;
  const mentionsArea = selected.some((vendor) =>
    vendorMentionsNeighborhood(vendor, hub.name),
  );
  if (mentionsArea) return false;
  const areaPool = vendorsServingNeighborhood(vendors, hub.name).filter((vendor) =>
    vendorMentionsNeighborhood(vendor, hub.name),
  );
  return areaPool.length === 0;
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

  const assigned = assignNeighborhoodSlices(vendors, cap);
  const slice = assigned.get(hub.slug) ?? [];
  if (slice.length >= Math.min(cap, pool.length) || pool.length < MIN_SLICE) {
    return slice.slice(0, cap);
  }

  const used = new Set(slice.map((vendor) => vendor.id));
  const filled = [...slice];
  const remainder = pool
    .filter((vendor) => !used.has(vendor.id))
    .sort(
      (a, b) =>
        neighborhoodScore(b, hub) - neighborhoodScore(a, hub) ||
        a.displayName.localeCompare(b.displayName),
    );
  for (const vendor of remainder) {
    filled.push(vendor);
    if (filled.length >= cap) break;
  }
  return filled.slice(0, cap);
}

export function neighborhoodPairwiseVendorOverlap(
  vendors: Vendor[],
  limit = 10,
): Array<{ left: string; right: string; shared: number; leftSlugs: string[]; rightSlugs: string[] }> {
  const hubs = listNeighborhoods();
  const slices = hubs.map((hub) => ({
    slug: hub.slug,
    slugs: selectNeighborhoodVendors(vendors, hub, limit).map((vendor) => vendor.slug),
  }));
  const pairs: Array<{
    left: string;
    right: string;
    shared: number;
    leftSlugs: string[];
    rightSlugs: string[];
  }> = [];
  for (let i = 0; i < slices.length; i += 1) {
    for (let j = i + 1; j < slices.length; j += 1) {
      const left = slices[i]!;
      const right = slices[j]!;
      const rightSet = new Set(right.slugs);
      const shared = left.slugs.filter((slug) => rightSet.has(slug)).length;
      pairs.push({
        left: left.slug,
        right: right.slug,
        shared,
        leftSlugs: left.slugs,
        rightSlugs: right.slugs,
      });
    }
  }
  return pairs;
}

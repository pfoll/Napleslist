import { vendorServesNaplesWide } from "@/lib/search";
import type { Vendor } from "@/lib/types";

const TIER_RANK = { anchor: 0, preferred: 1, basic: 2 } as const;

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

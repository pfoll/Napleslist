import type { BillingStatus, ListingTier, Vendor } from "@/lib/types";

export type PlacementVendor = Pick<
  Vendor,
  "claimed" | "listingTier" | "preferred"
> & {
  billingStatus?: BillingStatus | null;
};

export function isPaidFeaturedVendor(vendor: PlacementVendor): boolean {
  if (!vendor.claimed) return false;
  const paidTier =
    vendor.listingTier === "preferred" ||
    vendor.listingTier === "anchor" ||
    vendor.preferred === true;
  if (!paidTier) return false;
  if (vendor.billingStatus && vendor.billingStatus !== "active") return false;
  return vendor.listingTier === "preferred" || vendor.listingTier === "anchor";
}

export function publicListingTier(vendor: PlacementVendor): ListingTier {
  return isPaidFeaturedVendor(vendor) ? vendor.listingTier : "basic";
}

export function showsPreferredVendorBadge(vendor: PlacementVendor): boolean {
  return isPaidFeaturedVendor(vendor) && vendor.listingTier === "preferred";
}

export function showsCategoryAnchorBadge(vendor: PlacementVendor): boolean {
  return isPaidFeaturedVendor(vendor) && vendor.listingTier === "anchor";
}

export function publicPlacementLabel(vendor: PlacementVendor): string {
  if (showsCategoryAnchorBadge(vendor)) return "Exclusive Category Anchor";
  if (showsPreferredVendorBadge(vendor)) return "Preferred Vendor";
  return "Vetted Directory Pro";
}

export function resolvePublicPlacement<T extends PlacementVendor>(vendor: T): T {
  const paid = isPaidFeaturedVendor(vendor);
  return {
    ...vendor,
    listingTier: paid ? vendor.listingTier : "basic",
    preferred: paid && vendor.listingTier === "preferred",
  };
}

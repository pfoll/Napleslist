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

export function publicPlacementLabel(
  vendor: PlacementVendor & { license?: string | null },
): string {
  if (showsCategoryAnchorBadge(vendor)) return "Paid placement: Exclusive Category Anchor";
  if (showsPreferredVendorBadge(vendor)) return "Paid placement: Preferred Vendor";
  const license = vendor.license?.trim() ?? "";
  if (license && /\b(?:CAC|CFC|CMC|EC|ER|CGC|CBC|CRC|CPC|CCC|SCC|MRSA|MRSR|RG|RP|RB|RA|LCC|CUC|CF|JB)\s*#?\s*[A-Z]?\d{5,}\b/i.test(license)) {
    return "Licensed and Listed";
  }
  return "Listed Directory Pro";
}

export function showsFoundingPartnerSeal(
  vendor: PlacementVendor & { sealIssued?: boolean },
): boolean {
  return vendor.sealIssued === true;
}

export function resolvePublicPlacement<T extends PlacementVendor>(vendor: T): T {
  const paid = isPaidFeaturedVendor(vendor);
  return {
    ...vendor,
    listingTier: paid ? vendor.listingTier : "basic",
    preferred: paid && vendor.listingTier === "preferred",
  };
}

import { SEAT_CAPS } from "@/config/pricing";
import {
  FEATURED_VENDOR_CATEGORIES,
  type Vendor,
  type VendorCategory,
} from "@/lib/types";

export type SeatRow = {
  category: VendorCategory;
  anchorsTaken: number;
  preferredTaken: number;
  anchorsOpen: number;
  preferredOpen: number;
  label: string;
};

export function scarcityCategories(vendors: Vendor[]): VendorCategory[] {
  const extras = vendors
    .map((vendor) => vendor.category)
    .filter((category) => !FEATURED_VENDOR_CATEGORIES.includes(category as (typeof FEATURED_VENDOR_CATEGORIES)[number]));
  return [...FEATURED_VENDOR_CATEGORIES, ...new Set(extras)];
}

export function scarcityGrid(vendors: Vendor[]): SeatRow[] {
  return scarcityCategories(vendors).map((category) => {
    const inTrade = vendors.filter((vendor) => vendor.category === category);
    const anchorsTaken = inTrade.filter((vendor) => vendor.listingTier === "anchor")
      .length;
    const preferredTaken = inTrade.filter(
      (vendor) => vendor.listingTier === "preferred",
    ).length;
    const anchorsOpen = Math.max(0, SEAT_CAPS.anchorPerTrade - anchorsTaken);
    const preferredOpen = Math.max(
      0,
      SEAT_CAPS.preferredPerTrade - preferredTaken,
    );
    return {
      category,
      anchorsTaken,
      preferredTaken,
      anchorsOpen,
      preferredOpen,
      label: `${category}: ${anchorsOpen} Anchor & ${preferredOpen} Preferred spots open`,
    };
  });
}

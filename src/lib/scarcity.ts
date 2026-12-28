import { SEAT_CAPS } from "@/config/pricing";
import {
  FEATURED_VENDOR_CATEGORIES,
  type Vendor,
  type VendorCategory,
} from "@/lib/types";

export const FOUNDING_SEATS_PER_TRADE = {
  anchor: 1,
  preferred: 1,
  total: 2,
} as const;

export type SeatRow = {
  category: VendorCategory;
  anchorsTaken: number;
  preferredTaken: number;
  anchorsOpen: number;
  preferredOpen: number;
  foundingAnchorOpen: number;
  foundingPreferredOpen: number;
  foundingSeatsOpen: number;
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
    const paidAnchor = inTrade.some(
      (vendor) => vendor.listingTier === "anchor" && vendor.mrr > 0,
    );
    const paidPreferred = inTrade.some(
      (vendor) => vendor.listingTier === "preferred" && vendor.mrr > 0,
    );
    const foundingAnchorOpen = paidAnchor ? 0 : FOUNDING_SEATS_PER_TRADE.anchor;
    const foundingPreferredOpen = paidPreferred
      ? 0
      : FOUNDING_SEATS_PER_TRADE.preferred;
    const foundingSeatsOpen = foundingAnchorOpen + foundingPreferredOpen;
    return {
      category,
      anchorsTaken,
      preferredTaken,
      anchorsOpen,
      preferredOpen,
      foundingAnchorOpen,
      foundingPreferredOpen,
      foundingSeatsOpen,
      label: `${category}: ${foundingSeatsOpen} Founding Seats Open (${foundingAnchorOpen} Exclusive Category Anchor + ${foundingPreferredOpen} Founding Preferred Vendor)`,
    };
  });
}

import { SEAT_CAPS } from "@/config/pricing";
import { TRADE_CATEGORIES, type TradeCategory, type Vendor } from "@/lib/types";

export type SeatRow = {
  category: TradeCategory;
  anchorsTaken: number;
  preferredTaken: number;
  anchorsOpen: number;
  preferredOpen: number;
  label: string;
};

export function scarcityGrid(vendors: Vendor[]): SeatRow[] {
  return TRADE_CATEGORIES.map((category) => {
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

import type { ListingTier, Vendor, VendorEventCounters } from "@/lib/types";

export const PREFERRED_BADGE_URL =
  "https://napleslist.com/badges/naples-list-preferred-vendor-2027-light.png";

export function listingTierLabel(tier: ListingTier): string {
  if (tier === "anchor") return "Category Anchor";
  if (tier === "preferred") return "Preferred Vendor";
  return "Free Directory Listing";
}

export function vendorProfileUrl(slug: string): string {
  return `https://napleslist.com/services/${slug}`;
}

export function formatMonthlyRoiReceipt(
  vendor: Pick<Vendor, "displayName" | "slug" | "listingTier">,
  counters: Pick<
    VendorEventCounters,
    "profile_views" | "call_clicks" | "website_clicks" | "quote_requests"
  >,
): string {
  const paid = vendor.listingTier === "anchor" || vendor.listingTier === "preferred";
  const badgeLine = paid
    ? `Verified Trust Badge: ${PREFERRED_BADGE_URL}`
    : "Verified Trust Badge: Upgrade to Preferred Vendor or Category Anchor to receive the verified trust badge.";

  return [
    `${vendor.displayName}`,
    "Naples List monthly ROI receipt",
    "",
    `Listing tier: ${listingTierLabel(vendor.listingTier)}`,
    `Profile Views: ${counters.profile_views}`,
    `Direct Call Clicks: ${counters.call_clicks}`,
    `Website Clicks: ${counters.website_clicks}`,
    `Quote Requests: ${counters.quote_requests}`,
    "",
    `Live profile: ${vendorProfileUrl(vendor.slug)}`,
    badgeLine,
  ].join("\n");
}

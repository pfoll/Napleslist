import {
  getHoaPartner,
  hoaPartnerIsIndexable,
  hoaPartnerPath,
  hoaPartnerPrintPath,
  hoaPartnerRefUrl,
  listApprovedHoaPartners,
  listDraftHoaPartnerPaths,
  listHoaPartners,
  type HoaPartner,
} from "@/data/hoa-partners";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorsInCategory,
} from "@/lib/category-slug";
import {
  isPaidFeaturedVendor,
  publicPlacementLabel,
  showsFoundingPartnerSeal,
} from "@/lib/vendor-placement";
import type { Vendor } from "@/lib/types";

export {
  getHoaPartner,
  hoaPartnerIsIndexable,
  hoaPartnerPath,
  hoaPartnerPrintPath,
  hoaPartnerRefUrl,
  listApprovedHoaPartners,
  listDraftHoaPartnerPaths,
  listHoaPartners,
};
export type { HoaPartner };

export type HoaTradeSection = {
  category: string;
  slug: string;
  hubHref: string;
  vendors: Vendor[];
  /** When fewer than 2 listings, show a hub link instead of the thin list. */
  thin: boolean;
};

function sealFirst(a: Vendor, b: Vendor): number {
  const aSeal = a.sealIssued === true ? 0 : 1;
  const bSeal = b.sealIssued === true ? 0 : 1;
  if (aSeal !== bSeal) return aSeal - bSeal;
  const rank = { anchor: 0, preferred: 1, basic: 2 } as const;
  const aRank = isPaidFeaturedVendor(a) ? rank[a.listingTier] : 2;
  const bRank = isPaidFeaturedVendor(b) ? rank[b.listingTier] : 2;
  if (aRank !== bRank) return aRank - bRank;
  return a.displayName.localeCompare(b.displayName);
}

export function buildHoaTradeSections(vendors: Vendor[]): HoaTradeSection[] {
  return activeServiceCategories(vendors)
    .map((category) => {
      const members = vendorsInCategory(vendors, category).slice().sort(sealFirst);
      const slug = categoryToSlug(category);
      return {
        category,
        slug,
        hubHref: `/services/category/${slug}`,
        vendors: members,
        thin: members.length < 2,
      };
    })
    .filter((section) => section.vendors.length > 0)
    .sort((a, b) => a.category.localeCompare(b.category));
}

export function hoaVendorShowsSeal(vendor: Vendor): boolean {
  return showsFoundingPartnerSeal(vendor);
}

export function hoaVendorPaidLabel(vendor: Vendor): string | null {
  if (!isPaidFeaturedVendor(vendor)) return null;
  const label = publicPlacementLabel(vendor);
  return label.startsWith("Paid placement") ? label : `Paid placement: ${label}`;
}

export const HOA_INDEPENDENCE_NOTE =
  "An independent Naples List resource, not an association endorsement";

export const HOA_DISCLOSURE_LINE =
  "An independent resource from Naples List. Not an endorsement by the association or its management company. Paid placements are labeled.";

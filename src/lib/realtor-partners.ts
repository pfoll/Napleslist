import { categoryToSlug, vendorsInCategory } from "@/lib/category-slug";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";
import type { PublicVendor } from "@/lib/vendor-sanitize";
import type { Vendor } from "@/lib/types";

export const REALTOR_CONCIERGE_PATH_PREFIX = "/with";

export type RealtorFirst90DayCategory = {
  slug: string;
  category: string;
  label: string;
  costGuideSlug: string;
};

/** Six first-90-day homeowner categories for the closing short list. */
export const REALTOR_FIRST_90_DAY_CATEGORIES: readonly RealtorFirst90DayCategory[] = [
  {
    slug: "air-duct-dryer-vent-cleaning",
    category: "Air Duct & Dryer Vent Cleaning",
    label: "Air Duct & Dryer Vent Cleaning",
    costGuideSlug: "air-duct-dryer-vent-cleaning-cost",
  },
  {
    slug: "plumbing",
    category: "Plumbing",
    label: "Plumbing",
    costGuideSlug: "plumbing-water-heater-cost",
  },
  {
    slug: "hvac",
    category: "HVAC",
    label: "HVAC",
    costGuideSlug: "ac-repair-hvac-service-cost",
  },
  {
    slug: "home-watch",
    category: "Home Watch",
    label: "Home Watch",
    costGuideSlug: "home-watch-cost",
  },
  {
    slug: "impact-windows-doors",
    category: "Impact Windows & Doors",
    label: "Impact Windows",
    costGuideSlug: "impact-windows-doors-cost",
  },
  {
    slug: "pool",
    category: "Pool",
    label: "Pool Service",
    costGuideSlug: "pool-service-repair-cost",
  },
] as const;

export const DEFAULT_REALTOR_FEATURED_CATEGORY_SLUGS =
  REALTOR_FIRST_90_DAY_CATEGORIES.map((entry) => entry.slug);

export type RealtorPartner = {
  slug: string;
  agentName: string;
  brokerage: string;
  title: string;
  phone: string;
  email: string;
  monogram: string;
  serviceAreas: string[];
  welcomeNote: string;
  isDemo: boolean;
  featuredCategorySlugs: string[];
};

export type RealtorShortListListing = {
  slug: string;
  displayName: string;
  phone: string | null;
  phoneHref: string | null;
  license: string | null;
  category: string;
  profileHref: string;
};

export type RealtorShortListSection = {
  slug: string;
  category: string;
  label: string;
  costGuideSlug: string;
  categoryHref: string;
  costGuideHref: string;
  listings: RealtorShortListListing[];
  isOpenSlot: boolean;
};

type ShortListVendor = Pick<
  Vendor | PublicVendor,
  | "slug"
  | "displayName"
  | "name"
  | "phone"
  | "phoneHref"
  | "license"
  | "category"
  | "listingTier"
  | "blurb"
  | "services"
  | "verifiedLicense"
>;

const DEMO_PARTNER: RealtorPartner = {
  slug: "demo",
  agentName: "Sample Naples Luxury Agent",
  brokerage: "Naples Coastal Realty",
  title: "Luxury Residential Advisor",
  phone: "(239) 555-0142",
  email: "demo@napleslist.com",
  monogram: "SN",
  serviceAreas: ["Naples", "Port Royal", "Aqualane Shores", "Pelican Bay"],
  welcomeNote:
    "A quiet first-90-day short list for your new Naples home, prepared with Naples List listed pros.",
  isDemo: true,
  featuredCategorySlugs: [...DEFAULT_REALTOR_FEATURED_CATEGORY_SLUGS],
};

const PARTNERS: RealtorPartner[] = [DEMO_PARTNER];

export function listRealtorPartners(): RealtorPartner[] {
  return [...PARTNERS];
}

export function listIndexableRealtorPartners(): RealtorPartner[] {
  return PARTNERS.filter((partner) => !partner.isDemo);
}

export function getRealtorPartner(slug: string): RealtorPartner | null {
  const normalized = String(slug ?? "")
    .trim()
    .toLowerCase();
  if (!normalized) return null;
  return PARTNERS.find((partner) => partner.slug === normalized) ?? null;
}

export function realtorConciergePath(slug: string): string {
  return `${REALTOR_CONCIERGE_PATH_PREFIX}/${slug}`;
}

function resolveFeaturedCategories(
  partner: RealtorPartner,
): RealtorFirst90DayCategory[] {
  const wanted = new Set(
    (partner.featuredCategorySlugs.length
      ? partner.featuredCategorySlugs
      : DEFAULT_REALTOR_FEATURED_CATEGORY_SLUGS
    ).map((slug) => categoryToSlug(slug)),
  );
  return REALTOR_FIRST_90_DAY_CATEGORIES.filter((entry) => wanted.has(entry.slug));
}

function toShortListListing(vendor: ShortListVendor): RealtorShortListListing {
  const license =
    hasRealFlLicense(vendor) && vendor.license?.trim()
      ? vendor.license.trim()
      : null;
  return {
    slug: vendor.slug,
    displayName: vendor.displayName || vendor.name,
    phone: vendor.phone,
    phoneHref: vendor.phoneHref,
    license,
    category: vendor.category,
    profileHref: `/services/${vendor.slug}`,
  };
}

/**
 * Builds the first-90-day short list from live directory vendors.
 * Never invents vendors for empty categories such as Home Watch.
 */
export function getRealtorShortList(
  partner: RealtorPartner,
  vendors: ShortListVendor[],
  options?: { limitPerCategory?: number },
): RealtorShortListSection[] {
  const limit = Math.max(1, Math.min(options?.limitPerCategory ?? 3, 3));
  return resolveFeaturedCategories(partner).map((entry) => {
    const matches = vendorsInCategory(vendors, entry.category).slice(0, limit);
    const listings = matches.map(toShortListListing);
    return {
      slug: entry.slug,
      category: entry.category,
      label: entry.label,
      costGuideSlug: entry.costGuideSlug,
      categoryHref: `/services/category/${entry.slug}`,
      costGuideHref: `/guides/${entry.costGuideSlug}`,
      listings,
      isOpenSlot: listings.length === 0,
    };
  });
}

export function realtorPartnerContainsEmDash(partner: RealtorPartner): boolean {
  const surfaces = [
    partner.slug,
    partner.agentName,
    partner.brokerage,
    partner.title,
    partner.phone,
    partner.email,
    partner.monogram,
    partner.welcomeNote,
    ...partner.serviceAreas,
    ...partner.featuredCategorySlugs,
  ];
  return surfaces.some((value) => value.includes("—"));
}

export function realtorShortListContainsEmDash(
  sections: RealtorShortListSection[],
): boolean {
  return sections.some((section) => {
    const values = [
      section.slug,
      section.category,
      section.label,
      section.costGuideSlug,
      section.categoryHref,
      section.costGuideHref,
      ...section.listings.flatMap((listing) => [
        listing.slug,
        listing.displayName,
        listing.phone ?? "",
        listing.phoneHref ?? "",
        listing.license ?? "",
        listing.category,
        listing.profileHref,
      ]),
    ];
    return values.some((value) => value.includes("—"));
  });
}

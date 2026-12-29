import {
  FEATURED_VENDOR_CATEGORIES,
  HOME_WATCH_CATEGORY,
  PEST_CONTROL_CATEGORY,
  PLUMBING_CATEGORY,
  PUBLIC_GUIDE_CATEGORIES,
  ROOFING_CATEGORY,
  TRADE_CATEGORIES,
  WATER_DAMAGE_CATEGORY,
  type Vendor,
} from "@/lib/types";

export function categoryToSlug(category: string): string {
  return category
    .trim()
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function slugToCategory(
  slug: string,
  categories: Iterable<string>,
): string | undefined {
  const target = categoryToSlug(slug);
  if (!target) return undefined;
  for (const category of categories) {
    if (categoryToSlug(category) === target) return category;
  }
  return undefined;
}

export function seedServiceCategories(): string[] {
  return [
    ...new Set([
      ...TRADE_CATEGORIES,
      ...FEATURED_VENDOR_CATEGORIES,
      ...PUBLIC_GUIDE_CATEGORIES,
    ]),
  ];
}

export function activeServiceCategories(
  vendors: Array<Pick<Vendor, "category">>,
): string[] {
  const seen = new Set<string>();
  const categories: string[] = [];
  for (const category of [
    ...seedServiceCategories(),
    ...vendors.map((vendor) => vendor.category),
  ]) {
    const trimmed = category.trim();
    if (!trimmed) continue;
    const slug = categoryToSlug(trimmed);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    categories.push(trimmed);
  }
  return categories;
}

function vendorHaystack(
  vendor: Pick<Vendor, "category" | "displayName" | "blurb"> & {
    services?: string[];
    name?: string;
  },
): string {
  return [
    vendor.category,
    vendor.displayName,
    vendor.name ?? "",
    vendor.blurb,
    ...(vendor.services ?? []),
  ]
    .join(" ")
    .toLowerCase();
}

export function vendorBelongsToCategory(
  vendor: Pick<Vendor, "category" | "displayName" | "blurb"> & {
    services?: string[];
    name?: string;
  },
  category: string,
): boolean {
  const slug = categoryToSlug(category);
  if (!slug) return false;
  if (categoryToSlug(vendor.category) === slug) return true;
  const haystack = vendorHaystack(vendor);
  if (slug === categoryToSlug(WATER_DAMAGE_CATEGORY)) {
    return /water damage|water mitigation|water extraction|water cleanup|water damage repair/.test(
      haystack,
    );
  }
  if (slug === categoryToSlug(PLUMBING_CATEGORY)) {
    return /\bplumbing\b|\bplumber\b|water heater/.test(haystack);
  }
  if (slug === categoryToSlug(ROOFING_CATEGORY)) {
    // "Roof washing" / sealing as a painting side service is not roofing.
    // Only cross-list real roof repair/replacement/inspection work.
    return (
      /\broofing\b/.test(haystack) ||
      /\broof\s+(?:repair|replacement|inspection|install|leak)\b/.test(haystack)
    );
  }
  if (slug === categoryToSlug(PEST_CONTROL_CATEGORY)) {
    // Turf/lawn pest language belongs on Lawn & Landscaping, not Pest Control.
    if (
      /\b(?:turf|lawn)\s+pest\b/.test(haystack) &&
      !/\btermite\b|\bstructural\s+pest\b|\bwdo\b/.test(haystack)
    ) {
      return false;
    }
    return /\bpest\s+control\b|\btermite\b|\bwdo\b/.test(haystack);
  }
  if (slug === categoryToSlug(HOME_WATCH_CATEGORY)) {
    return /\bhome[\s-]?watch\b/.test(haystack);
  }
  return false;
}

export function vendorsInCategory<
  T extends Pick<Vendor, "category" | "listingTier" | "displayName" | "blurb"> & {
    services?: string[];
    name?: string;
  },
>(vendors: T[], category: string): T[] {
  const rank = { anchor: 0, preferred: 1, basic: 2 } as const;
  return vendors
    .filter((vendor) => vendorBelongsToCategory(vendor, category))
    .sort(
      (a, b) =>
        rank[a.listingTier] - rank[b.listingTier] ||
        a.displayName.localeCompare(b.displayName),
    );
}

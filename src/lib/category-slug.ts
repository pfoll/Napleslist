import {
  FEATURED_VENDOR_CATEGORIES,
  TRADE_CATEGORIES,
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
  return [...new Set([...TRADE_CATEGORIES, ...FEATURED_VENDOR_CATEGORIES])];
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

export function vendorsInCategory<T extends Pick<Vendor, "category" | "listingTier" | "displayName">>(
  vendors: T[],
  category: string,
): T[] {
  const slug = categoryToSlug(category);
  const rank = { anchor: 0, preferred: 1, basic: 2 } as const;
  return vendors
    .filter((vendor) => categoryToSlug(vendor.category) === slug)
    .sort(
      (a, b) =>
        rank[a.listingTier] - rank[b.listingTier] ||
        a.displayName.localeCompare(b.displayName),
    );
}

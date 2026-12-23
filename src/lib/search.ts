import { directoryPicks } from "@/data/directory";
import type { DirectoryCategory, Vendor } from "@/lib/types";

export function searchVendors(vendors: Vendor[], query: string): Vendor[] {
  const q = query.trim().toLowerCase();
  if (!q) return vendors;
  return vendors.filter((vendor) => {
    const haystack = [
      vendor.displayName,
      vendor.name,
      vendor.category,
      vendor.blurb,
      vendor.serviceArea ?? "",
      ...vendor.services,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function searchDirectory(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: { category: DirectoryCategory; name: string; blurb: string }[] = [];
  for (const [category, picks] of Object.entries(directoryPicks) as [
    DirectoryCategory,
    (typeof directoryPicks)[DirectoryCategory],
  ][]) {
    for (const pick of picks) {
      const haystack = `${pick.name} ${pick.neighborhood} ${pick.blurb} ${pick.meta}`.toLowerCase();
      if (haystack.includes(q)) {
        hits.push({ category, name: pick.name, blurb: pick.blurb });
      }
    }
  }
  return hits;
}

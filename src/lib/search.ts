import { directoryPicks } from "@/data/directory";
import type { DirectoryCategory, Vendor } from "@/lib/types";

export const NAPLES_NEIGHBORHOODS = [
  "Pelican Bay",
  "Park Shore",
  "North Naples",
  "Old Naples",
  "Briarwood",
  "Vanderbilt Beach",
  "Pine Ridge",
  "Golden Gate",
  "Bonita Springs",
  "Marco Island",
] as const;

export const HOME_SEARCH_PLACEHOLDER =
  "Search AC, pool, painting, Pelican Bay...";
export const SERVICES_SEARCH_PLACEHOLDER =
  "Search AC, pool, painting, or Pelican Bay";

export const SEARCH_PLACEHOLDER_QUERIES = [
  "AC",
  "pool",
  "painting",
  "Pelican Bay",
] as const;

const TRADE_SYNONYMS: Record<string, string[]> = {
  ac: ["ac", "air conditioning", "hvac", "a/c", "air conditioner"],
  "air conditioning": ["ac", "air conditioning", "hvac", "a/c"],
  hvac: ["hvac", "ac", "air conditioning", "heating"],
  duct: ["duct", "dryer vent", "air duct", "duct cleaning"],
  "dryer vent": ["dryer vent", "duct", "air duct"],
  pool: ["pool", "pools", "pool service"],
  paint: ["paint", "painter", "painting"],
  painter: ["paint", "painter", "painting"],
  painting: ["paint", "painter", "painting"],
  electric: ["electric", "electrician", "electrical"],
  electrician: ["electric", "electrician", "electrical"],
  lawn: ["lawn", "landscape", "landscaping", "landscaper"],
  landscape: ["lawn", "landscape", "landscaping"],
  shutter: ["shutter", "shutters", "hurricane shutter"],
  window: ["window", "windows", "impact window"],
  detail: ["detail", "detailing", "ceramic", "ceramic coating"],
  ceramic: ["ceramic", "ceramic coating", "detailing"],
  mold: ["mold", "mould", "remediation"],
  clean: ["clean", "cleaning", "maid", "house cleaning"],
  maid: ["maid", "clean", "cleaning"],
  remodel: ["remodel", "remodeling", "bath", "kitchen"],
  bath: ["bath", "bathroom", "remodel", "remodeling"],
  kitchen: ["kitchen", "remodel", "remodeling"],
  paver: ["paver", "pavers"],
  tree: ["tree", "trees", "stump"],
  handyman: ["handyman", "home maintenance"],
  lighting: ["lighting", "landscape lighting", "outdoor lighting"],
};

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

function vendorHaystack(vendor: Vendor): string {
  return [
    vendor.displayName,
    vendor.name,
    vendor.category,
    vendor.blurb,
    vendor.serviceArea ?? "",
    vendor.address ?? "",
    ...vendor.services,
  ]
    .join(" ")
    .toLowerCase();
}

function hasTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (term.length <= 3) {
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i").test(
      haystack,
    );
  }
  return haystack.includes(term);
}

export function vendorServesNaplesWide(vendor: Vendor): boolean {
  const area = `${vendor.serviceArea ?? ""} ${vendor.address ?? ""} ${vendor.blurb}`.toLowerCase();
  return /naples|collier|southwest florida|\bswfl\b|marco island/.test(area);
}

function queryNeighborhood(query: string): string | undefined {
  return NAPLES_NEIGHBORHOODS.find((neighborhood) => {
    const value = neighborhood.toLowerCase();
    return query === value || query.includes(value);
  });
}

function synonymTerms(query: string): string[] {
  if (TRADE_SYNONYMS[query]) return TRADE_SYNONYMS[query]!;
  const tokens = query.split(" ");
  const terms = new Set<string>([query]);
  for (const token of tokens) {
    for (const synonym of TRADE_SYNONYMS[token] ?? []) {
      terms.add(synonym);
    }
  }
  return [...terms];
}

export function searchVendors(vendors: Vendor[], query: string): Vendor[] {
  const q = normalizeQuery(query);
  if (!q) return vendors;
  const neighborhood = queryNeighborhood(q);
  const terms = synonymTerms(q);

  return vendors.filter((vendor) => {
    const haystack = vendorHaystack(vendor);
    if (hasTerm(haystack, q) || terms.some((term) => hasTerm(haystack, term))) {
      return true;
    }
    if (neighborhood && vendorServesNaplesWide(vendor)) {
      return true;
    }
    return false;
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

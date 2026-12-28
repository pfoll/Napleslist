import { directoryPicks } from "@/data/directory";
import type { DirectoryCategory, Vendor } from "@/lib/types";

export const NAPLES_NEIGHBORHOODS = [
  "Pelican Bay",
  "Park Shore",
  "North Naples",
  "Old Naples",
  "Briarwood",
  "Port Royal",
  "Vanderbilt Beach",
  "Pine Ridge",
  "Golden Gate",
  "Bonita Springs",
  "Marco Island",
] as const;

export const HOME_SEARCH_PLACEHOLDER =
  "Search plumbers, painting, AC, Pelican Bay...";
export const SERVICES_SEARCH_PLACEHOLDER =
  "Search plumbers, painting, AC, or Pelican Bay";

export const SEARCH_PLACEHOLDER_QUERIES = [
  "plumbers",
  "painting",
  "AC",
  "Pelican Bay",
] as const;

const TRADE_GROUPS: string[][] = [
  ["plumber", "plumbers", "plumbing"],
  ["painter", "painters", "painting", "paint"],
  ["roofer", "roofers", "roofing", "roof"],
  ["electrician", "electricians", "electrical", "electric"],
  [
    "landscaper",
    "landscapers",
    "landscaping",
    "landscape",
    "lawn",
    "irrigation",
  ],
  ["cleaner", "cleaners", "cleaning", "clean", "maid", "house cleaning"],
  [
    "detailer",
    "detailers",
    "detailing",
    "detail",
    "ceramic",
    "ceramic coating",
  ],
  ["mover", "movers", "moving"],
  ["shutter", "shutters", "hurricane shutter", "hurricane shutters"],
  ["window", "windows", "impact window", "impact windows"],
  [
    "duct",
    "ducts",
    "vent",
    "vents",
    "air duct",
    "dryer vent",
    "duct cleaning",
  ],
  [
    "remodeler",
    "remodelers",
    "contractor",
    "contractors",
    "remodeling",
    "remodel",
    "bath",
    "kitchen",
  ],
  ["paver", "pavers", "hardscape"],
  [
    "arborist",
    "tree trimmer",
    "tree trimmers",
    "tree services",
    "tree",
    "trees",
    "stump",
  ],
  [
    "ac",
    "a/c",
    "air conditioner",
    "air conditioners",
    "heating",
    "hvac",
    "air conditioning",
  ],
  ["pool", "pools", "pool service"],
  ["mold", "mould", "remediation"],
  [
    "water damage",
    "water damage restoration",
    "water mitigation",
    "flood",
    "extraction",
  ],
  ["pest", "pests", "pest control", "termite", "termites"],
  ["roof", "roofing", "roofer", "roofers"],
  ["handyman", "home maintenance"],
  ["lighting", "landscape lighting", "outdoor lighting"],
];

const SYNONYM_INDEX = new Map<string, string[]>();
for (const group of TRADE_GROUPS) {
  for (const term of group) {
    SYNONYM_INDEX.set(term, group);
  }
}

function normalizeQuery(query: string): string {
  return query
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\ba\s*\/\s*c\b/g, "ac");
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

function addGroupTerms(terms: Set<string>, key: string) {
  const group = SYNONYM_INDEX.get(key);
  if (!group) return;
  for (const synonym of group) terms.add(synonym);
}

export function synonymTerms(query: string): string[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  const terms = new Set<string>([q]);
  addGroupTerms(terms, q);
  const tokens = q.split(" ");
  for (const token of tokens) {
    terms.add(token);
    addGroupTerms(terms, token);
  }
  for (let index = 0; index < tokens.length - 1; index += 1) {
    addGroupTerms(terms, `${tokens[index]} ${tokens[index + 1]}`);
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

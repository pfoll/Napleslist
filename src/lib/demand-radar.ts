import {
  assertStorageWritable,
  blobTokenPresent,
  getStorageAvailability,
  invalidateBlobTextCache,
  readPrivateBlobText,
  shouldRetryUnavailableBlobRead,
  throwIfUnavailable,
  writePrivateBlobText,
  StorageUnavailableError,
} from "@/lib/blob-access";
import type { TradeCategory, Vendor } from "@/lib/types";
import { TRADE_CATEGORIES } from "@/lib/types";

export const DEMAND_RADAR_BLOB_PATH = "ops/demand-radar.json";

export const MONETIZATION_PLAYS = [
  "Priority Anchor & Lead Rental",
  "Fast-Start Preferred & Lead Rental",
  "Established / High-Competition",
] as const;

export type MonetizationPlay = (typeof MONETIZATION_PLAYS)[number];

export type DemandRadarProspect = {
  name: string;
  rating: number;
  reviews: number;
  category: string;
  website: string | null;
  phone: string | null;
  rank: number | null;
};

export type DemandRadarDemand = {
  naples_city_searches: number;
  dma_searches: number;
  cpc_used_for_commercial_value: number;
  monthly_commercial_search_value: number;
  [key: string]: unknown;
};

export type DemandRadarSupply = {
  maps_results: number;
  leader_name: string | null;
  leader_rating: number | null;
  leader_reviews: number;
  top5_avg_reviews: number;
  sweet_spot_count: number;
  sweet_spot_prospects: DemandRadarProspect[];
  [key: string]: unknown;
};

export type DemandRadarCategory = {
  category: string;
  demand: DemandRadarDemand;
  supply: DemandRadarSupply;
  licensing: string | null;
  filter_bucket: string | null;
  recommended_play: string | null;
  mismatch_score: number;
  mismatch_rank: number | null;
  quoteRequests?: number;
};

export type DemandRadarMatrix = {
  title: string;
  pulled_at: string | null;
  source: string | null;
  totals: Record<string, unknown>;
  categories: DemandRadarCategory[];
};

export type EnrichedDemandRadarCategory = DemandRadarCategory & {
  quoteRequests: number;
  vendorCount: number;
  monetizationPlay: MonetizationPlay;
};

export type EnrichedDemandRadarMatrix = Omit<DemandRadarMatrix, "categories"> & {
  categories: EnrichedDemandRadarCategory[];
  empty: boolean;
};

export type DemandRadarSignal = {
  category: string;
  mismatchScore: number;
  monthlyCommercialSearchValue: number;
  naplesCitySearches: number;
  dmaSearches: number;
  cpc: number;
  top5AvgReviews: number;
  monetizationPlay: MonetizationPlay;
  quoteRequests: number;
  vendorCount: number;
};

export type MarketSignalContext = {
  signals: DemandRadarSignal[];
  maxCommercialValue: number;
};

const TRADE_ALIASES: Record<TradeCategory, string[]> = {
  HVAC: ["hvac", "air conditioning", "ac repair", "heating", "cooling"],
  Painting: ["painting", "painter", "paint"],
  Pool: ["pool", "lanai", "cage", "rescreen", "screen enclosure", "spa"],
  Pavers: ["paver", "pavers", "driveway", "hardscape"],
  "Stone & Countertops": ["stone", "countertop", "countertops", "granite", "quartz"],
  "Outdoor Lighting": ["outdoor lighting", "landscape lighting", "lighting"],
  Cleaning: ["cleaning", "cleaner", "maid", "janitorial"],
  Handyman: ["handyman", "handy man"],
  Remodeling: ["remodel", "remodeling", "renovation", "kitchen", "bath"],
  "Tree Services": ["tree", "arbor", "stump"],
  Electrical: ["electrical", "electrician", "electric"],
  Roofing: ["roofing", "roofer", "roof repair", "roof replacement", "reroof"],
};

const globalRadar = globalThis as typeof globalThis & {
  __naplesDemandRadar?: DemandRadarMatrix;
};

function blobEnabled(): boolean {
  return blobTokenPresent();
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function emptyDemandRadar(): DemandRadarMatrix {
  return {
    title: "Naples Demand Radar",
    pulled_at: null,
    source: null,
    totals: {},
    categories: [],
  };
}

export function normalizeMonetizationPlay(
  filterBucket?: string | null,
  recommendedPlay?: string | null,
): MonetizationPlay {
  const haystack = `${filterBucket ?? ""} ${recommendedPlay ?? ""}`.toLowerCase();
  if (
    haystack.includes("licensed lead rental") ||
    haystack.includes("priority anchor") ||
    /(^|[^a-z])anchor([^a-z]|$)/.test(haystack)
  ) {
    return "Priority Anchor & Lead Rental";
  }
  if (
    haystack.includes("unlicensed") ||
    haystack.replace(/[^a-z]/g, "").includes("subout") ||
    haystack.includes("fast-start") ||
    haystack.includes("fast start") ||
    haystack.includes("preferred")
  ) {
    return "Fast-Start Preferred & Lead Rental";
  }
  if (haystack.includes("crowded") || haystack.includes("established") || haystack.includes("high-competition")) {
    return "Established / High-Competition";
  }
  return "Fast-Start Preferred & Lead Rental";
}

function parseProspect(raw: unknown, fallbackCategory: string): DemandRadarProspect | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const name = asString(item.name);
  if (!name) return null;
  return {
    name,
    rating: asNumber(item.rating),
    reviews: asNumber(item.reviews),
    category: asString(item.category) ?? fallbackCategory,
    website: asString(item.website),
    phone: asString(item.phone),
    rank: item.rank == null ? null : asNumber(item.rank),
  };
}

function parseCategory(raw: unknown): DemandRadarCategory | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const category = asString(item.category);
  if (!category) return null;
  const demandRaw = item.demand && typeof item.demand === "object" ? (item.demand as Record<string, unknown>) : {};
  const supplyRaw = item.supply && typeof item.supply === "object" ? (item.supply as Record<string, unknown>) : {};
  const prospects = Array.isArray(supplyRaw.sweet_spot_prospects)
    ? supplyRaw.sweet_spot_prospects
        .map((prospect) => parseProspect(prospect, category))
        .filter((prospect): prospect is DemandRadarProspect => Boolean(prospect))
    : [];

  return {
    category,
    demand: {
      ...demandRaw,
      naples_city_searches: asNumber(demandRaw.naples_city_searches),
      dma_searches: asNumber(demandRaw.dma_searches),
      cpc_used_for_commercial_value: asNumber(demandRaw.cpc_used_for_commercial_value),
      monthly_commercial_search_value: asNumber(demandRaw.monthly_commercial_search_value),
    },
    supply: {
      ...supplyRaw,
      maps_results: asNumber(supplyRaw.maps_results),
      leader_name: asString(supplyRaw.leader_name),
      leader_rating: supplyRaw.leader_rating == null ? null : asNumber(supplyRaw.leader_rating),
      leader_reviews: asNumber(supplyRaw.leader_reviews),
      top5_avg_reviews: asNumber(supplyRaw.top5_avg_reviews),
      sweet_spot_count: asNumber(supplyRaw.sweet_spot_count, prospects.length),
      sweet_spot_prospects: prospects,
    },
    licensing: asString(item.licensing),
    filter_bucket: asString(item.filter_bucket),
    recommended_play: asString(item.recommended_play),
    mismatch_score: asNumber(item.mismatch_score),
    mismatch_rank: item.mismatch_rank == null ? null : asNumber(item.mismatch_rank),
    quoteRequests: asNumber(item.quoteRequests),
  };
}

export function parseDemandRadarMatrix(raw: unknown): DemandRadarMatrix {
  if (!raw || typeof raw !== "object") {
    throw new Error("Demand Radar payload must be a JSON object");
  }
  const item = raw as Record<string, unknown>;
  if (!Array.isArray(item.categories)) {
    throw new Error("Demand Radar payload requires a categories array");
  }
  const categories = item.categories
    .map(parseCategory)
    .filter((category): category is DemandRadarCategory => Boolean(category));
  if (item.categories.length > 0 && categories.length === 0) {
    throw new Error("Demand Radar categories could not be parsed");
  }
  return {
    title: asString(item.title) ?? "Naples Demand Radar",
    pulled_at: asString(item.pulled_at),
    source: asString(item.source),
    totals: item.totals && typeof item.totals === "object" ? (item.totals as Record<string, unknown>) : {},
    categories,
  };
}

export function matchDemandCategory(
  vendorCategory: string | null | undefined,
  services: string[] = [],
  categories: Array<Pick<DemandRadarCategory, "category">> = [],
): string | null {
  if (!categories.length) return null;
  const categoryNeedle = normalizeToken(vendorCategory ?? "");
  const serviceNeedles = services.map(normalizeToken).filter(Boolean);
  if (!categoryNeedle && !serviceNeedles.length) return null;

  const exactCategory = categories.find((item) => categoryNeedle && categoryNeedle === normalizeToken(item.category));
  if (exactCategory) return exactCategory.category;

  const trade = TRADE_CATEGORIES.find((item) => normalizeToken(item) === categoryNeedle);
  const aliases = trade
    ? [normalizeToken(trade), ...TRADE_ALIASES[trade]]
    : categoryNeedle
      ? [categoryNeedle]
      : serviceNeedles;

  let best: { category: string; score: number } | null = null;
  for (const item of categories) {
    const haystack = normalizeToken(item.category);
    let score = 0;
    for (const alias of aliases) {
      if (!alias) continue;
      if (haystack === alias) score = Math.max(score, 100);
      else if (haystack.includes(alias) || alias.includes(haystack)) score = Math.max(score, 70 + alias.length);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { category: item.category, score };
    }
  }
  if (best) return best.category;
  if (categoryNeedle) return null;

  const exactService = categories.find((item) =>
    serviceNeedles.some((needle) => needle === normalizeToken(item.category)),
  );
  return exactService?.category ?? null;
}

export function demandRadarFactor(
  signal: DemandRadarSignal | null | undefined,
  maxCommercialValue: number,
): number {
  if (!signal) return 12;
  const mismatch = Math.min(100, Math.max(0, signal.mismatchScore));
  const valueNorm =
    maxCommercialValue > 0
      ? Math.min(100, (signal.monthlyCommercialSearchValue / maxCommercialValue) * 100)
      : 0;
  return Math.min(100, Math.max(0, mismatch * 0.65 + valueNorm * 0.35));
}

export function marketSignalDetail(signal: DemandRadarSignal | null | undefined): string {
  if (!signal) return "No Demand Radar match for this exception";
  const value = Math.round(signal.monthlyCommercialSearchValue).toLocaleString("en-US");
  return `${signal.category} · Mismatch ${Math.round(signal.mismatchScore)} · $${value}/mo search value`;
}

export function toDemandRadarSignals(
  matrix: DemandRadarMatrix,
  quoteRequests: Record<string, number> = {},
  vendors: Vendor[] = [],
): DemandRadarSignal[] {
  return matrix.categories.map((category) => {
    const vendorCount = vendors.filter((vendor) => {
      const matched = matchDemandCategory(vendor.category, vendor.services, matrix.categories);
      return matched === category.category;
    }).length;
    const rolledQuotes = Object.entries(quoteRequests).reduce((sum, [key, count]) => {
      if (key === category.category) return sum + count;
      return matchDemandCategory(key, [], [category]) === category.category ? sum + count : sum;
    }, category.quoteRequests ?? 0);
    return {
      category: category.category,
      mismatchScore: category.mismatch_score,
      monthlyCommercialSearchValue: category.demand.monthly_commercial_search_value,
      naplesCitySearches: category.demand.naples_city_searches,
      dmaSearches: category.demand.dma_searches,
      cpc: category.demand.cpc_used_for_commercial_value,
      top5AvgReviews: category.supply.top5_avg_reviews,
      monetizationPlay: normalizeMonetizationPlay(category.filter_bucket, category.recommended_play),
      quoteRequests: rolledQuotes,
      vendorCount,
    };
  });
}

export function enrichDemandRadar(
  matrix: DemandRadarMatrix,
  quoteRequests: Record<string, number> = {},
  vendors: Vendor[] = [],
): EnrichedDemandRadarMatrix {
  const signals = toDemandRadarSignals(matrix, quoteRequests, vendors);
  const byCategory = new Map(signals.map((signal) => [signal.category, signal]));
  return {
    ...matrix,
    empty: matrix.categories.length === 0,
    categories: matrix.categories.map((category) => {
      const signal = byCategory.get(category.category);
      return {
        ...category,
        filter_bucket: signal?.monetizationPlay ?? normalizeMonetizationPlay(category.filter_bucket, category.recommended_play),
        recommended_play: signal?.monetizationPlay ?? normalizeMonetizationPlay(category.filter_bucket, category.recommended_play),
        quoteRequests: signal?.quoteRequests ?? 0,
        vendorCount: signal?.vendorCount ?? 0,
        monetizationPlay: signal?.monetizationPlay ?? "Fast-Start Preferred & Lead Rental",
      };
    }),
  };
}

export function topMismatchOpportunities(signals: DemandRadarSignal[], limit = 3): DemandRadarSignal[] {
  return [...signals]
    .sort((a, b) => b.mismatchScore - a.mismatchScore || b.monthlyCommercialSearchValue - a.monthlyCommercialSearchValue)
    .slice(0, limit);
}

export function maxCommercialValue(signals: DemandRadarSignal[]): number {
  return signals.reduce((max, signal) => Math.max(max, signal.monthlyCommercialSearchValue), 0);
}

async function readBlobMatrix(): Promise<DemandRadarMatrix | null> {
  const outcome = await readPrivateBlobText(DEMAND_RADAR_BLOB_PATH);
  throwIfUnavailable(outcome);
  if (outcome.kind === "missing") return null;
  if (!outcome.text.trim()) return null;
  return parseDemandRadarMatrix(JSON.parse(outcome.text) as unknown);
}

async function writeBlobMatrix(matrix: DemandRadarMatrix): Promise<void> {
  assertStorageWritable();
  await writePrivateBlobText(DEMAND_RADAR_BLOB_PATH, JSON.stringify(matrix));
  invalidateBlobTextCache(DEMAND_RADAR_BLOB_PATH);
}

function memoryMatrix(): DemandRadarMatrix {
  if (!globalRadar.__naplesDemandRadar) {
    globalRadar.__naplesDemandRadar = emptyDemandRadar();
  }
  return globalRadar.__naplesDemandRadar;
}

export async function loadDemandRadar(): Promise<DemandRadarMatrix> {
  if (!blobEnabled()) return memoryMatrix();
  if (
    !getStorageAvailability().available &&
    !shouldRetryUnavailableBlobRead()
  ) {
    globalRadar.__naplesDemandRadar = undefined;
    const availability = getStorageAvailability();
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }
  const remote = await readBlobMatrix();
  if (remote) {
    globalRadar.__naplesDemandRadar = remote;
    return remote;
  }
  // Clean missing: ephemeral empty for this request only. Never write-on-read
  // and never latch empty into a warm cache that could later overwrite Blob.
  return emptyDemandRadar();
}

export async function saveDemandRadar(matrix: DemandRadarMatrix): Promise<DemandRadarMatrix> {
  const parsed = parseDemandRadarMatrix(matrix);
  if (blobEnabled()) assertStorageWritable();
  globalRadar.__naplesDemandRadar = parsed;
  if (blobEnabled()) {
    await writeBlobMatrix(parsed);
  }
  return parsed;
}

export function resetDemandRadarMemoryForTests(): void {
  globalRadar.__naplesDemandRadar = undefined;
}

export function slugifyVendorName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || `vendor-${Date.now()}`;
}

export function phoneHrefFrom(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `tel:+${digits}`;
  return digits ? `tel:+${digits}` : null;
}

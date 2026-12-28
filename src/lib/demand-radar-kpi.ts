import type { EnrichedDemandRadarCategory } from "@/lib/demand-radar";

export type DemandRadarKpiId =
  | "categories"
  | "sweet-spot"
  | "commercial-value"
  | "live-quotes";

export type DemandRadarSortKey =
  | "mismatch_score"
  | "monthly_commercial_search_value"
  | "naples_city_searches"
  | "dma_searches"
  | "cpc"
  | "top5_avg_reviews"
  | "leader_reviews"
  | "quoteRequests"
  | "sweet_spot"
  | "category";

export const DEMAND_RADAR_KPI_IDS: DemandRadarKpiId[] = [
  "categories",
  "sweet-spot",
  "commercial-value",
  "live-quotes",
];

export const DEMAND_RADAR_KPI_PILLS: Record<DemandRadarKpiId, string> = {
  categories: "All categories",
  "sweet-spot": "Sweet-spot operators",
  "commercial-value": "Monthly commercial value",
  "live-quotes": "Live quote requests",
};

export function isDemandRadarKpiId(value: string): value is DemandRadarKpiId {
  return (DEMAND_RADAR_KPI_IDS as string[]).includes(value);
}

export function sweetSpotOperatorCount(row: EnrichedDemandRadarCategory): number {
  const listed = row.supply.sweet_spot_prospects.length;
  return listed > 0 ? listed : row.supply.sweet_spot_count;
}

export function demandRadarKpiSort(mode: DemandRadarKpiId | null): {
  sortKey: DemandRadarSortKey;
  sortDir: "desc" | "asc";
} {
  if (mode === "sweet-spot") return { sortKey: "sweet_spot", sortDir: "desc" };
  if (mode === "commercial-value") {
    return { sortKey: "monthly_commercial_search_value", sortDir: "desc" };
  }
  if (mode === "live-quotes") return { sortKey: "quoteRequests", sortDir: "desc" };
  return { sortKey: "mismatch_score", sortDir: "desc" };
}

export function demandRadarSortValue(
  row: EnrichedDemandRadarCategory,
  key: DemandRadarSortKey,
): string | number {
  switch (key) {
    case "category":
      return row.category;
    case "monthly_commercial_search_value":
      return row.demand.monthly_commercial_search_value;
    case "naples_city_searches":
      return row.demand.naples_city_searches;
    case "dma_searches":
      return row.demand.dma_searches;
    case "cpc":
      return row.demand.cpc_used_for_commercial_value;
    case "top5_avg_reviews":
      return row.supply.top5_avg_reviews;
    case "leader_reviews":
      return row.supply.leader_reviews;
    case "quoteRequests":
      return row.quoteRequests;
    case "sweet_spot":
      return sweetSpotOperatorCount(row);
    default:
      return row.mismatch_score;
  }
}

export function filterDemandRadarByKpi(
  categories: EnrichedDemandRadarCategory[],
  mode: DemandRadarKpiId | null,
): EnrichedDemandRadarCategory[] {
  if (mode === "sweet-spot") {
    return categories.filter((row) => sweetSpotOperatorCount(row) > 0);
  }
  if (mode === "live-quotes") {
    return categories.filter((row) => row.quoteRequests > 0);
  }
  return categories;
}

export function sortDemandRadarCategories(
  categories: EnrichedDemandRadarCategory[],
  sortKey: DemandRadarSortKey,
  sortDir: "desc" | "asc",
): EnrichedDemandRadarCategory[] {
  return [...categories].sort((a, b) => {
    const left = demandRadarSortValue(a, sortKey);
    const right = demandRadarSortValue(b, sortKey);
    if (typeof left === "string" && typeof right === "string") {
      return sortDir === "asc" ? left.localeCompare(right) : right.localeCompare(left);
    }
    return sortDir === "asc" ? Number(left) - Number(right) : Number(right) - Number(left);
  });
}

export function applyDemandRadarKpiView(
  categories: EnrichedDemandRadarCategory[],
  mode: DemandRadarKpiId | null,
  sortKey?: DemandRadarSortKey,
  sortDir?: "desc" | "asc",
): EnrichedDemandRadarCategory[] {
  const kpiSort = demandRadarKpiSort(mode);
  return sortDemandRadarCategories(
    filterDemandRadarByKpi(categories, mode),
    sortKey ?? kpiSort.sortKey,
    sortDir ?? kpiSort.sortDir,
  );
}

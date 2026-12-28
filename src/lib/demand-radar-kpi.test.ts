import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EnrichedDemandRadarCategory } from "./demand-radar";
import {
  applyDemandRadarKpiView,
  DEMAND_RADAR_KPI_PILLS,
  demandRadarKpiSort,
  filterDemandRadarByKpi,
} from "./demand-radar-kpi";

function category(
  name: string,
  input: {
    sweetSpot?: number;
    commercial?: number;
    quotes?: number;
    mismatch?: number;
  },
): EnrichedDemandRadarCategory {
  const sweetSpot = input.sweetSpot ?? 0;
  return {
    category: name,
    demand: {
      naples_city_searches: 10,
      dma_searches: 20,
      cpc_used_for_commercial_value: 50,
      monthly_commercial_search_value: input.commercial ?? 0,
    },
    supply: {
      maps_results: 5,
      leader_name: null,
      leader_rating: null,
      leader_reviews: 10,
      top5_avg_reviews: 12,
      sweet_spot_count: sweetSpot,
      sweet_spot_prospects: Array.from({ length: sweetSpot }, (_, index) => ({
        name: `${name} ${index + 1}`,
        rating: 4.8,
        reviews: 20,
        category: name,
        website: null,
        phone: null,
        rank: index + 1,
      })),
    },
    licensing: null,
    filter_bucket: null,
    recommended_play: null,
    mismatch_score: input.mismatch ?? 0,
    mismatch_rank: null,
    quoteRequests: input.quotes ?? 0,
    vendorCount: 1,
    monetizationPlay: "Fast-Start Preferred & Lead Rental",
  };
}

describe("Demand Radar KPI filter and sort helpers", () => {
  const rows = [
    category("HVAC", { sweetSpot: 2, commercial: 900, quotes: 0, mismatch: 40 }),
    category("Plumbing", { sweetSpot: 5, commercial: 400, quotes: 3, mismatch: 70 }),
    category("Painting", { sweetSpot: 0, commercial: 1200, quotes: 1, mismatch: 55 }),
  ];

  it("resets to all categories and default mismatch sort", () => {
    const view = applyDemandRadarKpiView(rows, "categories");
    assert.deepEqual(
      view.map((row) => row.category),
      ["Plumbing", "Painting", "HVAC"],
    );
    assert.deepEqual(demandRadarKpiSort("categories"), {
      sortKey: "mismatch_score",
      sortDir: "desc",
    });
    assert.equal(DEMAND_RADAR_KPI_PILLS.categories, "All categories");
  });

  it("filters and sorts by highest sweet-spot operator supply", () => {
    const view = applyDemandRadarKpiView(rows, "sweet-spot");
    assert.deepEqual(
      view.map((row) => row.category),
      ["Plumbing", "HVAC"],
    );
    assert.equal(filterDemandRadarByKpi(rows, "sweet-spot").length, 2);
  });

  it("sorts by highest monthly commercial value", () => {
    const view = applyDemandRadarKpiView(rows, "commercial-value");
    assert.deepEqual(
      view.map((row) => row.category),
      ["Painting", "HVAC", "Plumbing"],
    );
  });

  it("filters to categories with live homeowner quote requests", () => {
    const view = applyDemandRadarKpiView(rows, "live-quotes");
    assert.deepEqual(
      view.map((row) => row.category),
      ["Plumbing", "Painting"],
    );
    assert.equal(view.every((row) => row.quoteRequests > 0), true);
  });
});

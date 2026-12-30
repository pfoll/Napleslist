/**
 * Naples Home Price Index v1 aggregated tables.
 * Declared permit values only. No permit numbers, addresses, contractor names, or owner names.
 * Source: Collier County Growth Management monthly issued-permit reports, compiled by Naples List.
 */
export const PRICE_INDEX_MIN_CELL_N = 10 as const;

export const PRICE_INDEX_META = {
  "version": "v1",
  "builtAt": "2026-12-29",
  "dateModified": "2026-12-30",
  "temporalCoverage": "2023-01-02/2026-11-30",
  "windowLabel": "January 2023 through November 2026",
  "trailingWindowLabel": "December 2025 through November 2026",
  "permitCount": 82698,
  "sourcePage": "https://www.collier.gov/Business-Resources/Building-Permits-Construction/Meetings-Advisory-Boards-Reports/Monthly-Building-Permit-Reports",
  "missingMonths": {
    "2023-12": "No December 2023 issued-permits file is linked on the county reports page (only the applied file).",
    "2024-04": "The linked April 2024 issued file is a duplicate of March 2024."
  },
  "incompleteQuarters": {
    "2023Q4": "Missing December 2023 issued file",
    "2024Q2": "Missing April 2024 issued file (duplicate of March)",
    "2026Q4": "Partial quarter: October and November 2026 only"
  },
  "minCellN": 10,
  "license": "https://creativecommons.org/licenses/by/4.0/",
  "attribution": "Naples List, napleslist.com/price-index",
  "measurementTechnique": "Median and interquartile range of Declared Value on residential building permits issued by Collier County Growth Management, after dropping revisions, cancelled or denied statuses, non-residential classes, and declared values at or below $100 or above $1,000,000."
} as const;

export const PRICE_INDEX_JOB_LABELS: Record<string, string> = {
  "ac_replacement": "AC / mechanical changeout (Mechanical permits, PRAR)",
  "aluminum_screen_enclosure": "Aluminum / screen enclosure (PRAS)",
  "garage_door": "Garage door (PRSD)",
  "pool_alteration_resurfacing": "Pool alteration / resurfacing (Pool permits, PRSPL, Alteration/Remodel)",
  "pool_new_construction": "New pool construction (Pool permits, PRSPL, New Construction / Accessory / Addition)",
  "roof_replacement": "Roof replacement (Roof / Reroof permits, PRRF)",
  "shutters_doors_windows_combined": "Shutters / doors / windows combined permit (PRSD)",
  "shutters_storm_protection": "Shutters / storm protection / screening systems (PRSD)",
  "solar": "Solar (PRSO)",
  "water_heater_replacement": "Water heater replacement (Plumbing permits, PRWH)",
  "windows_doors_only": "Windows and doors only (PRSD)"
};

export const PRICE_INDEX_SHORT_LABELS: Record<string, string> = {
  ac_replacement: "AC changeout",
  roof_replacement: "Roof replacement",
  water_heater_replacement: "Water heater",
  pool_new_construction: "New pool",
  pool_alteration_resurfacing: "Pool resurfacing",
  windows_doors_only: "Windows and doors",
  shutters_storm_protection: "Hurricane shutters",
  aluminum_screen_enclosure: "Screen enclosure",
  garage_door: "Garage door",
  solar: "Solar",
  shutters_doors_windows_combined: "Shutters, doors, and windows (combined)",
};

export type PriceIndexStats = {
  n: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
};

export type PriceIndexTrailingJob = PriceIndexStats & {
  job: string;
  label: string;
  window: string;
};

export type PriceIndexYearRow = PriceIndexStats & {
  job: string;
  year: number;
};

export type PriceIndexQuarterRow = PriceIndexStats & {
  job: string;
  quarter: string;
};

export type PriceIndexAreaRow = PriceIndexStats & {
  job: string;
  areaGroup: string;
  window: string;
};

export type PriceIndexDwellingRow = PriceIndexStats & {
  job: string;
  dwelling: string;
};

export type PriceIndexZipRow = PriceIndexStats & {
  job: string;
  zip: string;
  area: string;
};

export const PRICE_INDEX_TRAILING_12M: PriceIndexTrailingJob[] = [
  {
    "job": "ac_replacement",
    "label": "AC / mechanical changeout (Mechanical permits, PRAR)",
    "window": "2025-12 to 2026-11",
    "n": 8002,
    "p25": 7475.0,
    "median": 9214.0,
    "p75": 11957.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "label": "Aluminum / screen enclosure (PRAS)",
    "window": "2025-12 to 2026-11",
    "n": 1813,
    "p25": 9500.0,
    "median": 13340.0,
    "p75": 19469.0
  },
  {
    "job": "garage_door",
    "label": "Garage door (PRSD)",
    "window": "2025-12 to 2026-11",
    "n": 565,
    "p25": 2455.0,
    "median": 3892.0,
    "p75": 5300.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "label": "Pool alteration / resurfacing (Pool permits, PRSPL, Alteration/Remodel)",
    "window": "2025-12 to 2026-11",
    "n": 136,
    "p25": 30000.0,
    "median": 60000.0,
    "p75": 95500.0
  },
  {
    "job": "pool_new_construction",
    "label": "New pool construction (Pool permits, PRSPL, New Construction / Accessory / Addition)",
    "window": "2025-12 to 2026-11",
    "n": 1304,
    "p25": 35000.0,
    "median": 68378.0,
    "p75": 100000.0
  },
  {
    "job": "roof_replacement",
    "label": "Roof replacement (Roof / Reroof permits, PRRF)",
    "window": "2025-12 to 2026-11",
    "n": 2518,
    "p25": 12000.0,
    "median": 20900.0,
    "p75": 40832.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "label": "Shutters / doors / windows combined permit (PRSD)",
    "window": "2025-12 to 2026-11",
    "n": 2,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "label": "Shutters / storm protection / screening systems (PRSD)",
    "window": "2025-12 to 2026-11",
    "n": 1559,
    "p25": 9251.0,
    "median": 13894.0,
    "p75": 19954.0
  },
  {
    "job": "solar",
    "label": "Solar (PRSO)",
    "window": "2025-12 to 2026-11",
    "n": 313,
    "p25": 5841.0,
    "median": 22042.0,
    "p75": 36888.0
  },
  {
    "job": "water_heater_replacement",
    "label": "Water heater replacement (Plumbing permits, PRWH)",
    "window": "2025-12 to 2026-11",
    "n": 1669,
    "p25": 1686.0,
    "median": 1978.0,
    "p75": 2269.0
  },
  {
    "job": "windows_doors_only",
    "label": "Windows and doors only (PRSD)",
    "window": "2025-12 to 2026-11",
    "n": 3477,
    "p25": 8500.0,
    "median": 15520.0,
    "p75": 27748.0
  }
];

export const PRICE_INDEX_BY_YEAR: PriceIndexYearRow[] = [
  {
    "job": "ac_replacement",
    "year": 2023,
    "n": 6188,
    "p25": 6670.0,
    "median": 7886.0,
    "p75": 10256.0
  },
  {
    "job": "ac_replacement",
    "year": 2024,
    "n": 6403,
    "p25": 7000.0,
    "median": 8399.0,
    "p75": 10743.0
  },
  {
    "job": "ac_replacement",
    "year": 2025,
    "n": 7138,
    "p25": 7400.0,
    "median": 9100.0,
    "p75": 11888.0
  },
  {
    "job": "ac_replacement",
    "year": 2026,
    "n": 7504,
    "p25": 7475.0,
    "median": 9216.0,
    "p75": 11902.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "year": 2023,
    "n": 1755,
    "p25": 8000.0,
    "median": 12175.0,
    "p75": 18500.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "year": 2024,
    "n": 1845,
    "p25": 9200.0,
    "median": 14000.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "year": 2025,
    "n": 1828,
    "p25": 9219.0,
    "median": 13205.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "year": 2026,
    "n": 1693,
    "p25": 9650.0,
    "median": 13200.0,
    "p75": 19400.0
  },
  {
    "job": "garage_door",
    "year": 2025,
    "n": 245,
    "p25": 2455.0,
    "median": 3465.0,
    "p75": 4987.0
  },
  {
    "job": "garage_door",
    "year": 2026,
    "n": 515,
    "p25": 2486.0,
    "median": 3908.0,
    "p75": 5500.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "year": 2023,
    "n": 92,
    "p25": 21500.0,
    "median": 50066.0,
    "p75": 90000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "year": 2024,
    "n": 98,
    "p25": 32265.0,
    "median": 58850.0,
    "p75": 91455.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "year": 2025,
    "n": 101,
    "p25": 25000.0,
    "median": 45000.0,
    "p75": 80000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "year": 2026,
    "n": 133,
    "p25": 30000.0,
    "median": 60000.0,
    "p75": 97000.0
  },
  {
    "job": "pool_new_construction",
    "year": 2023,
    "n": 1384,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 92049.0
  },
  {
    "job": "pool_new_construction",
    "year": 2024,
    "n": 1240,
    "p25": 35000.0,
    "median": 65200.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "year": 2025,
    "n": 1128,
    "p25": 35000.0,
    "median": 65250.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "year": 2026,
    "n": 1209,
    "p25": 35000.0,
    "median": 68000.0,
    "p75": 100000.0
  },
  {
    "job": "roof_replacement",
    "year": 2023,
    "n": 3748,
    "p25": 12695.0,
    "median": 19500.0,
    "p75": 37638.0
  },
  {
    "job": "roof_replacement",
    "year": 2024,
    "n": 3327,
    "p25": 13395.0,
    "median": 23400.0,
    "p75": 48000.0
  },
  {
    "job": "roof_replacement",
    "year": 2025,
    "n": 3134,
    "p25": 12000.0,
    "median": 20264.0,
    "p75": 41045.0
  },
  {
    "job": "roof_replacement",
    "year": 2026,
    "n": 2309,
    "p25": 12000.0,
    "median": 21400.0,
    "p75": 40832.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "year": 2023,
    "n": 5288,
    "p25": 6476.0,
    "median": 12514.0,
    "p75": 21501.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "year": 2024,
    "n": 5694,
    "p25": 6846.0,
    "median": 12793.0,
    "p75": 22954.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "year": 2025,
    "n": 3021,
    "p25": 6502.0,
    "median": 12849.0,
    "p75": 22350.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "year": 2026,
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "year": 2025,
    "n": 1148,
    "p25": 7288.0,
    "median": 12257.0,
    "p75": 18008.0
  },
  {
    "job": "shutters_storm_protection",
    "year": 2026,
    "n": 1469,
    "p25": 9399.0,
    "median": 13905.0,
    "p75": 20000.0
  },
  {
    "job": "solar",
    "year": 2023,
    "n": 900,
    "p25": 19288.0,
    "median": 34558.0,
    "p75": 52578.0
  },
  {
    "job": "solar",
    "year": 2024,
    "n": 583,
    "p25": 16030.0,
    "median": 29315.0,
    "p75": 44924.0
  },
  {
    "job": "solar",
    "year": 2025,
    "n": 571,
    "p25": 14809.0,
    "median": 30459.0,
    "p75": 47424.0
  },
  {
    "job": "solar",
    "year": 2026,
    "n": 271,
    "p25": 5948.0,
    "median": 22095.0,
    "p75": 36344.0
  },
  {
    "job": "water_heater_replacement",
    "year": 2023,
    "n": 1069,
    "p25": 1340.0,
    "median": 1696.0,
    "p75": 1962.0
  },
  {
    "job": "water_heater_replacement",
    "year": 2024,
    "n": 1172,
    "p25": 1616.0,
    "median": 1850.0,
    "p75": 2148.0
  },
  {
    "job": "water_heater_replacement",
    "year": 2025,
    "n": 1602,
    "p25": 1600.0,
    "median": 1850.0,
    "p75": 2231.0
  },
  {
    "job": "water_heater_replacement",
    "year": 2026,
    "n": 1523,
    "p25": 1697.0,
    "median": 1985.0,
    "p75": 2276.0
  },
  {
    "job": "windows_doors_only",
    "year": 2025,
    "n": 2154,
    "p25": 8082.0,
    "median": 15000.0,
    "p75": 29539.0
  },
  {
    "job": "windows_doors_only",
    "year": 2026,
    "n": 3215,
    "p25": 8500.0,
    "median": 15558.0,
    "p75": 27689.0
  }
];

export const PRICE_INDEX_BY_QUARTER: PriceIndexQuarterRow[] = [
  {
    "job": "ac_replacement",
    "quarter": "2023Q1",
    "n": 1527,
    "p25": 6500.0,
    "median": 7538.0,
    "p75": 10000.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2023Q2",
    "n": 1793,
    "p25": 6667.0,
    "median": 7810.0,
    "p75": 10500.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2023Q3",
    "n": 1742,
    "p25": 6746.0,
    "median": 7996.0,
    "p75": 10057.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2023Q4",
    "n": 1126,
    "p25": 6870.0,
    "median": 8035.0,
    "p75": 10418.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2024Q1",
    "n": 1602,
    "p25": 6802.0,
    "median": 8019.0,
    "p75": 10345.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2024Q2",
    "n": 1356,
    "p25": 7000.0,
    "median": 8196.0,
    "p75": 10295.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2024Q3",
    "n": 1747,
    "p25": 7000.0,
    "median": 8543.0,
    "p75": 11000.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2024Q4",
    "n": 1698,
    "p25": 7100.0,
    "median": 8598.0,
    "p75": 11380.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2025Q1",
    "n": 1655,
    "p25": 7300.0,
    "median": 8886.0,
    "p75": 11753.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2025Q2",
    "n": 1949,
    "p25": 7400.0,
    "median": 9000.0,
    "p75": 11638.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2025Q3",
    "n": 1863,
    "p25": 7531.0,
    "median": 9396.0,
    "p75": 12000.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2025Q4",
    "n": 1671,
    "p25": 7450.0,
    "median": 9169.0,
    "p75": 12000.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2026Q1",
    "n": 1761,
    "p25": 7400.0,
    "median": 8986.0,
    "p75": 11780.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2026Q2",
    "n": 2158,
    "p25": 7450.0,
    "median": 9367.0,
    "p75": 12124.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2026Q3",
    "n": 2244,
    "p25": 7500.0,
    "median": 9264.0,
    "p75": 11833.0
  },
  {
    "job": "ac_replacement",
    "quarter": "2026Q4",
    "n": 1341,
    "p25": 7499.0,
    "median": 9146.0,
    "p75": 11739.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2023Q1",
    "n": 460,
    "p25": 7018.0,
    "median": 12000.0,
    "p75": 17120.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2023Q2",
    "n": 426,
    "p25": 7742.0,
    "median": 12704.0,
    "p75": 19715.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2023Q3",
    "n": 578,
    "p25": 8012.0,
    "median": 12000.0,
    "p75": 18000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2023Q4",
    "n": 291,
    "p25": 9674.0,
    "median": 13690.0,
    "p75": 19256.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2024Q1",
    "n": 557,
    "p25": 8700.0,
    "median": 13100.0,
    "p75": 19500.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2024Q2",
    "n": 348,
    "p25": 8975.0,
    "median": 14630.0,
    "p75": 21100.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2024Q3",
    "n": 531,
    "p25": 9018.0,
    "median": 13700.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2024Q4",
    "n": 409,
    "p25": 10000.0,
    "median": 15000.0,
    "p75": 21040.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2025Q1",
    "n": 467,
    "p25": 8725.0,
    "median": 12670.0,
    "p75": 18000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2025Q2",
    "n": 464,
    "p25": 9478.0,
    "median": 13000.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2025Q3",
    "n": 480,
    "p25": 9500.0,
    "median": 13998.0,
    "p75": 21000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2025Q4",
    "n": 417,
    "p25": 8989.0,
    "median": 14000.0,
    "p75": 19738.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2026Q1",
    "n": 388,
    "p25": 9500.0,
    "median": 13480.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2026Q2",
    "n": 486,
    "p25": 9225.0,
    "median": 12795.0,
    "p75": 19650.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2026Q3",
    "n": 499,
    "p25": 10038.0,
    "median": 13875.0,
    "p75": 18950.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "quarter": "2026Q4",
    "n": 320,
    "p25": 8529.0,
    "median": 12965.0,
    "p75": 19402.0
  },
  {
    "job": "garage_door",
    "quarter": "2025Q2",
    "n": 34,
    "p25": 2488.0,
    "median": 3325.0,
    "p75": 4994.0
  },
  {
    "job": "garage_door",
    "quarter": "2025Q3",
    "n": 104,
    "p25": 2441.0,
    "median": 3370.0,
    "p75": 4993.0
  },
  {
    "job": "garage_door",
    "quarter": "2025Q4",
    "n": 107,
    "p25": 2504.0,
    "median": 3623.0,
    "p75": 4887.0
  },
  {
    "job": "garage_door",
    "quarter": "2026Q1",
    "n": 136,
    "p25": 2351.0,
    "median": 3687.0,
    "p75": 4992.0
  },
  {
    "job": "garage_door",
    "quarter": "2026Q2",
    "n": 147,
    "p25": 2811.0,
    "median": 4300.0,
    "p75": 6265.0
  },
  {
    "job": "garage_door",
    "quarter": "2026Q3",
    "n": 147,
    "p25": 1891.0,
    "median": 3624.0,
    "p75": 5034.0
  },
  {
    "job": "garage_door",
    "quarter": "2026Q4",
    "n": 85,
    "p25": 3050.0,
    "median": 4500.0,
    "p75": 5917.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2023Q1",
    "n": 13,
    "p25": 18000.0,
    "median": 35000.0,
    "p75": 80000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2023Q2",
    "n": 26,
    "p25": 32440.0,
    "median": 73750.0,
    "p75": 106809.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2023Q3",
    "n": 42,
    "p25": 22365.0,
    "median": 50000.0,
    "p75": 77325.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2023Q4",
    "n": 11,
    "p25": 24000.0,
    "median": 35000.0,
    "p75": 56075.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2024Q1",
    "n": 15,
    "p25": 29000.0,
    "median": 60000.0,
    "p75": 77986.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2024Q2",
    "n": 15,
    "p25": 39382.0,
    "median": 65000.0,
    "p75": 98136.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2024Q3",
    "n": 37,
    "p25": 33059.0,
    "median": 53000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2024Q4",
    "n": 31,
    "p25": 37328.0,
    "median": 60000.0,
    "p75": 90910.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2025Q1",
    "n": 18,
    "p25": 32250.0,
    "median": 59482.0,
    "p75": 75000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2025Q2",
    "n": 30,
    "p25": 25000.0,
    "median": 47500.0,
    "p75": 85000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2025Q3",
    "n": 26,
    "p25": 24250.0,
    "median": 38850.0,
    "p75": 74250.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2025Q4",
    "n": 27,
    "p25": 25000.0,
    "median": 43990.0,
    "p75": 73625.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2026Q1",
    "n": 21,
    "p25": 25000.0,
    "median": 62868.0,
    "p75": 85000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2026Q2",
    "n": 34,
    "p25": 30500.0,
    "median": 52130.0,
    "p75": 93000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2026Q3",
    "n": 55,
    "p25": 28575.0,
    "median": 58850.0,
    "p75": 98350.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "quarter": "2026Q4",
    "n": 23,
    "p25": 33706.0,
    "median": 65000.0,
    "p75": 97000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2023Q1",
    "n": 318,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 86362.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2023Q2",
    "n": 354,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 91075.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2023Q3",
    "n": 471,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 91000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2023Q4",
    "n": 241,
    "p25": 44000.0,
    "median": 56000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2024Q1",
    "n": 348,
    "p25": 35000.0,
    "median": 60600.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2024Q2",
    "n": 233,
    "p25": 35000.0,
    "median": 60000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2024Q3",
    "n": 358,
    "p25": 35000.0,
    "median": 70000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2024Q4",
    "n": 301,
    "p25": 35000.0,
    "median": 70689.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2025Q1",
    "n": 244,
    "p25": 35000.0,
    "median": 59225.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2025Q2",
    "n": 306,
    "p25": 35000.0,
    "median": 62820.0,
    "p75": 95000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2025Q3",
    "n": 296,
    "p25": 35979.0,
    "median": 72500.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2025Q4",
    "n": 282,
    "p25": 35000.0,
    "median": 70000.0,
    "p75": 100750.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2026Q1",
    "n": 298,
    "p25": 35000.0,
    "median": 68000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2026Q2",
    "n": 343,
    "p25": 35000.0,
    "median": 69697.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2026Q3",
    "n": 374,
    "p25": 35000.0,
    "median": 66035.0,
    "p75": 100000.0
  },
  {
    "job": "pool_new_construction",
    "quarter": "2026Q4",
    "n": 194,
    "p25": 43545.0,
    "median": 70000.0,
    "p75": 100000.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2023Q1",
    "n": 1102,
    "p25": 12321.0,
    "median": 19000.0,
    "p75": 34500.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2023Q2",
    "n": 1145,
    "p25": 12615.0,
    "median": 20340.0,
    "p75": 37900.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2023Q3",
    "n": 950,
    "p25": 12804.0,
    "median": 18000.0,
    "p75": 33000.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2023Q4",
    "n": 551,
    "p25": 13154.0,
    "median": 21400.0,
    "p75": 46712.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2024Q1",
    "n": 919,
    "p25": 13500.0,
    "median": 22635.0,
    "p75": 46949.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2024Q2",
    "n": 723,
    "p25": 14112.0,
    "median": 25000.0,
    "p75": 54030.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2024Q3",
    "n": 850,
    "p25": 12000.0,
    "median": 22500.0,
    "p75": 50000.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2024Q4",
    "n": 835,
    "p25": 12940.0,
    "median": 23900.0,
    "p75": 43070.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2025Q1",
    "n": 997,
    "p25": 13500.0,
    "median": 21450.0,
    "p75": 44498.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2025Q2",
    "n": 741,
    "p25": 13000.0,
    "median": 20940.0,
    "p75": 46777.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2025Q3",
    "n": 734,
    "p25": 9962.0,
    "median": 19500.0,
    "p75": 36800.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2025Q4",
    "n": 662,
    "p25": 12300.0,
    "median": 18855.0,
    "p75": 35737.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2026Q1",
    "n": 685,
    "p25": 12000.0,
    "median": 20890.0,
    "p75": 40800.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2026Q2",
    "n": 752,
    "p25": 12000.0,
    "median": 20484.0,
    "p75": 40566.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2026Q3",
    "n": 547,
    "p25": 13000.0,
    "median": 25000.0,
    "p75": 40000.0
  },
  {
    "job": "roof_replacement",
    "quarter": "2026Q4",
    "n": 325,
    "p25": 11500.0,
    "median": 19000.0,
    "p75": 42300.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2023Q1",
    "n": 1334,
    "p25": 7000.0,
    "median": 12959.0,
    "p75": 21700.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2023Q2",
    "n": 1467,
    "p25": 6577.0,
    "median": 12390.0,
    "p75": 21522.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2023Q3",
    "n": 1582,
    "p25": 5891.0,
    "median": 12178.0,
    "p75": 20923.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2023Q4",
    "n": 905,
    "p25": 6697.0,
    "median": 12700.0,
    "p75": 22375.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2024Q1",
    "n": 1333,
    "p25": 7198.0,
    "median": 12858.0,
    "p75": 21500.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2024Q2",
    "n": 1351,
    "p25": 6620.0,
    "median": 12002.0,
    "p75": 21831.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2024Q3",
    "n": 1705,
    "p25": 6652.0,
    "median": 13139.0,
    "p75": 25000.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2024Q4",
    "n": 1305,
    "p25": 7000.0,
    "median": 12906.0,
    "p75": 23500.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2025Q1",
    "n": 1751,
    "p25": 6428.0,
    "median": 12280.0,
    "p75": 21547.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2025Q2",
    "n": 1225,
    "p25": 6569.0,
    "median": 13588.0,
    "p75": 23828.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2025Q3",
    "n": 38,
    "p25": 8408.0,
    "median": 16168.0,
    "p75": 24639.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2025Q4",
    "n": 7,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_doors_windows_combined",
    "quarter": "2026Q2",
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2025Q2",
    "n": 235,
    "p25": 6649.0,
    "median": 11981.0,
    "p75": 18120.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2025Q3",
    "n": 589,
    "p25": 7250.0,
    "median": 12095.0,
    "p75": 18000.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2025Q4",
    "n": 324,
    "p25": 7685.0,
    "median": 13100.0,
    "p75": 18225.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2026Q1",
    "n": 407,
    "p25": 8927.0,
    "median": 13699.0,
    "p75": 19522.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2026Q2",
    "n": 509,
    "p25": 9550.0,
    "median": 13500.0,
    "p75": 18710.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2026Q3",
    "n": 348,
    "p25": 9445.0,
    "median": 15233.0,
    "p75": 23557.0
  },
  {
    "job": "shutters_storm_protection",
    "quarter": "2026Q4",
    "n": 205,
    "p25": 9654.0,
    "median": 13852.0,
    "p75": 21035.0
  },
  {
    "job": "solar",
    "quarter": "2023Q1",
    "n": 223,
    "p25": 5866.0,
    "median": 26390.0,
    "p75": 51838.0
  },
  {
    "job": "solar",
    "quarter": "2023Q2",
    "n": 190,
    "p25": 17544.0,
    "median": 34402.0,
    "p75": 51842.0
  },
  {
    "job": "solar",
    "quarter": "2023Q3",
    "n": 275,
    "p25": 23637.0,
    "median": 35687.0,
    "p75": 53759.0
  },
  {
    "job": "solar",
    "quarter": "2023Q4",
    "n": 212,
    "p25": 23133.0,
    "median": 37477.0,
    "p75": 52678.0
  },
  {
    "job": "solar",
    "quarter": "2024Q1",
    "n": 201,
    "p25": 15918.0,
    "median": 29586.0,
    "p75": 48540.0
  },
  {
    "job": "solar",
    "quarter": "2024Q2",
    "n": 99,
    "p25": 17715.0,
    "median": 30518.0,
    "p75": 41500.0
  },
  {
    "job": "solar",
    "quarter": "2024Q3",
    "n": 128,
    "p25": 15603.0,
    "median": 30370.0,
    "p75": 42673.0
  },
  {
    "job": "solar",
    "quarter": "2024Q4",
    "n": 155,
    "p25": 17539.0,
    "median": 27563.0,
    "p75": 46058.0
  },
  {
    "job": "solar",
    "quarter": "2025Q1",
    "n": 166,
    "p25": 9316.0,
    "median": 25358.0,
    "p75": 44334.0
  },
  {
    "job": "solar",
    "quarter": "2025Q2",
    "n": 131,
    "p25": 17024.0,
    "median": 33452.0,
    "p75": 48239.0
  },
  {
    "job": "solar",
    "quarter": "2025Q3",
    "n": 150,
    "p25": 19363.0,
    "median": 34018.0,
    "p75": 51868.0
  },
  {
    "job": "solar",
    "quarter": "2025Q4",
    "n": 124,
    "p25": 11119.0,
    "median": 29614.0,
    "p75": 43625.0
  },
  {
    "job": "solar",
    "quarter": "2026Q1",
    "n": 87,
    "p25": 8121.0,
    "median": 23370.0,
    "p75": 37900.0
  },
  {
    "job": "solar",
    "quarter": "2026Q2",
    "n": 80,
    "p25": 6703.0,
    "median": 25562.0,
    "p75": 40967.0
  },
  {
    "job": "solar",
    "quarter": "2026Q3",
    "n": 47,
    "p25": 5944.0,
    "median": 22360.0,
    "p75": 35274.0
  },
  {
    "job": "solar",
    "quarter": "2026Q4",
    "n": 57,
    "p25": 5248.0,
    "median": 7382.0,
    "p75": 25436.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2023Q1",
    "n": 379,
    "p25": 1070.0,
    "median": 1490.0,
    "p75": 1835.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2023Q2",
    "n": 318,
    "p25": 1400.0,
    "median": 1723.0,
    "p75": 1956.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2023Q3",
    "n": 192,
    "p25": 1508.0,
    "median": 1800.0,
    "p75": 2000.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2023Q4",
    "n": 180,
    "p25": 1478.0,
    "median": 1744.0,
    "p75": 2002.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2024Q1",
    "n": 392,
    "p25": 1528.0,
    "median": 1800.0,
    "p75": 2080.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2024Q2",
    "n": 195,
    "p25": 1602.0,
    "median": 1839.0,
    "p75": 2161.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2024Q3",
    "n": 270,
    "p25": 1616.0,
    "median": 1854.0,
    "p75": 2138.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2024Q4",
    "n": 315,
    "p25": 1616.0,
    "median": 1864.0,
    "p75": 2206.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2025Q1",
    "n": 507,
    "p25": 1595.0,
    "median": 1796.0,
    "p75": 2262.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2025Q2",
    "n": 390,
    "p25": 1653.0,
    "median": 1934.0,
    "p75": 2249.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2025Q3",
    "n": 301,
    "p25": 1550.0,
    "median": 1881.0,
    "p75": 2250.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2025Q4",
    "n": 404,
    "p25": 1636.0,
    "median": 1888.0,
    "p75": 2161.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2026Q1",
    "n": 532,
    "p25": 1700.0,
    "median": 1973.0,
    "p75": 2245.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2026Q2",
    "n": 434,
    "p25": 1516.0,
    "median": 1985.0,
    "p75": 2297.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2026Q3",
    "n": 283,
    "p25": 1700.0,
    "median": 2000.0,
    "p75": 2350.0
  },
  {
    "job": "water_heater_replacement",
    "quarter": "2026Q4",
    "n": 274,
    "p25": 1700.0,
    "median": 1982.0,
    "p75": 2250.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2025Q2",
    "n": 219,
    "p25": 10000.0,
    "median": 15772.0,
    "p75": 30232.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2025Q3",
    "n": 1125,
    "p25": 8080.0,
    "median": 15382.0,
    "p75": 30000.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2025Q4",
    "n": 810,
    "p25": 7712.0,
    "median": 14993.0,
    "p75": 28543.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2026Q1",
    "n": 893,
    "p25": 8500.0,
    "median": 15560.0,
    "p75": 28419.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2026Q2",
    "n": 992,
    "p25": 7921.0,
    "median": 14441.0,
    "p75": 24858.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2026Q3",
    "n": 887,
    "p25": 9446.0,
    "median": 16990.0,
    "p75": 29127.0
  },
  {
    "job": "windows_doors_only",
    "quarter": "2026Q4",
    "n": 443,
    "p25": 8409.0,
    "median": 15699.0,
    "p75": 26966.0
  }
];

export const PRICE_INDEX_BY_AREA: PriceIndexAreaRow[] = [
  {
    "job": "ac_replacement",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 77,
    "p25": 9090.0,
    "median": 10499.0,
    "p75": 13705.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 2147,
    "p25": 7100.0,
    "median": 8725.0,
    "p75": 11109.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 11,
    "p25": 8100.0,
    "median": 9200.0,
    "p75": 11872.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 907,
    "p25": 7112.0,
    "median": 9480.0,
    "p75": 12505.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 170,
    "p25": 6612.0,
    "median": 8659.0,
    "p75": 10737.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 1111,
    "p25": 6976.0,
    "median": 8561.0,
    "p75": 10700.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 3573,
    "p25": 7957.0,
    "median": 9740.0,
    "p75": 12572.0
  },
  {
    "job": "ac_replacement",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 6,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 7,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 648,
    "p25": 9500.0,
    "median": 12760.0,
    "p75": 17225.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 439,
    "p25": 8680.0,
    "median": 12500.0,
    "p75": 18190.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 223,
    "p25": 9112.0,
    "median": 11298.0,
    "p75": 15000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 104,
    "p25": 11075.0,
    "median": 17094.0,
    "p75": 24888.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 371,
    "p25": 12270.0,
    "median": 17500.0,
    "p75": 25685.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 20,
    "p25": 1000.0,
    "median": 2000.0,
    "p75": 2000.0
  },
  {
    "job": "garage_door",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 7,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "garage_door",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 129,
    "p25": 1891.0,
    "median": 2668.0,
    "p75": 4650.0
  },
  {
    "job": "garage_door",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 67,
    "p25": 3244.0,
    "median": 4500.0,
    "p75": 5860.0
  },
  {
    "job": "garage_door",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 5,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "garage_door",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 79,
    "p25": 2492.0,
    "median": 3892.0,
    "p75": 4983.0
  },
  {
    "job": "garage_door",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 275,
    "p25": 2819.0,
    "median": 4314.0,
    "p75": 6161.0
  },
  {
    "job": "garage_door",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 3,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "pool_alteration_resurfacing",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 28,
    "p25": 21971.0,
    "median": 48460.0,
    "p75": 72613.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 24,
    "p25": 33750.0,
    "median": 60000.0,
    "p75": 71250.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 14,
    "p25": 26250.0,
    "median": 67500.0,
    "p75": 80000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 67,
    "p25": 38206.0,
    "median": 75000.0,
    "p75": 100000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 3,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 15,
    "p25": 50000.0,
    "median": 75000.0,
    "p75": 117500.0
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 439,
    "p25": 35000.0,
    "median": 65000.0,
    "p75": 105250.0
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 2,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 419,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 88634.0
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 133,
    "p25": 35000.0,
    "median": 46000.0,
    "p75": 95000.0
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 70,
    "p25": 61250.0,
    "median": 80000.0,
    "p75": 101750.0
  },
  {
    "job": "pool_new_construction",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 226,
    "p25": 70000.0,
    "median": 91100.0,
    "p75": 128074.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 26,
    "p25": 16027.0,
    "median": 31640.0,
    "p75": 61548.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 551,
    "p25": 9550.0,
    "median": 17000.0,
    "p75": 29188.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 8,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 632,
    "p25": 11500.0,
    "median": 16000.0,
    "p75": 23500.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 103,
    "p25": 6896.0,
    "median": 10000.0,
    "p75": 14000.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 287,
    "p25": 11650.0,
    "median": 19828.0,
    "p75": 38000.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 812,
    "p25": 22053.0,
    "median": 35894.0,
    "p75": 52500.0
  },
  {
    "job": "roof_replacement",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 99,
    "p25": 28500.0,
    "median": 49959.0,
    "p75": 57308.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_doors_windows_combined",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 9,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 597,
    "p25": 9510.0,
    "median": 13332.0,
    "p75": 17000.0
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 4,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 175,
    "p25": 9454.0,
    "median": 13675.0,
    "p75": 17748.0
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 51,
    "p25": 9517.0,
    "median": 13000.0,
    "p75": 15101.0
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 137,
    "p25": 6635.0,
    "median": 14611.0,
    "p75": 26777.0
  },
  {
    "job": "shutters_storm_protection",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 586,
    "p25": 9364.0,
    "median": 14649.0,
    "p75": 23045.0
  },
  {
    "job": "solar",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 5,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "solar",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 74,
    "p25": 5602.0,
    "median": 16868.0,
    "p75": 37250.0
  },
  {
    "job": "solar",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 85,
    "p25": 11880.0,
    "median": 26136.0,
    "p75": 43075.0
  },
  {
    "job": "solar",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 38,
    "p25": 18659.0,
    "median": 27486.0,
    "p75": 38616.0
  },
  {
    "job": "solar",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 46,
    "p25": 5024.0,
    "median": 9962.0,
    "p75": 25638.0
  },
  {
    "job": "solar",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 65,
    "p25": 4980.0,
    "median": 12200.0,
    "p75": 36000.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 21,
    "p25": 1300.0,
    "median": 1500.0,
    "p75": 1837.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 496,
    "p25": 1750.0,
    "median": 1991.0,
    "p75": 2241.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 158,
    "p25": 1421.0,
    "median": 1910.0,
    "p75": 2221.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 14,
    "p25": 2136.0,
    "median": 2286.0,
    "p75": 2556.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 258,
    "p25": 1600.0,
    "median": 1950.0,
    "p75": 2181.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 721,
    "p25": 1700.0,
    "median": 1993.0,
    "p75": 2400.0
  },
  {
    "job": "water_heater_replacement",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 1,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Bonita Springs (Collier portion)",
    "window": "2025-12 to 2026-11",
    "n": 47,
    "p25": 9292.0,
    "median": 13500.0,
    "p75": 28500.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "East Naples",
    "window": "2025-12 to 2026-11",
    "n": 805,
    "p25": 7115.0,
    "median": 13500.0,
    "p75": 21796.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Everglades area",
    "window": "2025-12 to 2026-11",
    "n": 6,
    "p25": null,
    "median": null,
    "p75": null
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Golden Gate / Golden Gate Estates",
    "window": "2025-12 to 2026-11",
    "n": 514,
    "p25": 9432.0,
    "median": 16866.0,
    "p75": 23812.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Immokalee / Ave Maria",
    "window": "2025-12 to 2026-11",
    "n": 43,
    "p25": 6764.0,
    "median": 11652.0,
    "p75": 21752.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Naples (central / coastal)",
    "window": "2025-12 to 2026-11",
    "n": 580,
    "p25": 7953.0,
    "median": 14475.0,
    "p75": 26970.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "North Naples",
    "window": "2025-12 to 2026-11",
    "n": 1363,
    "p25": 9000.0,
    "median": 16642.0,
    "p75": 30849.0
  },
  {
    "job": "windows_doors_only",
    "areaGroup": "Unassigned",
    "window": "2025-12 to 2026-11",
    "n": 119,
    "p25": 27844.0,
    "median": 49325.0,
    "p75": 64615.0
  }
];

export const PRICE_INDEX_BY_DWELLING: PriceIndexDwellingRow[] = [
  {
    "job": "ac_replacement",
    "dwelling": "condo_or_unit",
    "n": 12608,
    "p25": 6606.0,
    "median": 7846.0,
    "p75": 9668.0
  },
  {
    "job": "ac_replacement",
    "dwelling": "single_family_or_duplex",
    "n": 14625,
    "p25": 7600.0,
    "median": 9727.0,
    "p75": 12749.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "dwelling": "condo_or_unit",
    "n": 488,
    "p25": 5684.0,
    "median": 11365.0,
    "p75": 16500.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "dwelling": "single_family_or_duplex",
    "n": 6633,
    "p25": 9225.0,
    "median": 13356.0,
    "p75": 20000.0
  },
  {
    "job": "garage_door",
    "dwelling": "condo_or_unit",
    "n": 198,
    "p25": 1891.0,
    "median": 2458.0,
    "p75": 3323.0
  },
  {
    "job": "garage_door",
    "dwelling": "single_family_or_duplex",
    "n": 562,
    "p25": 3013.0,
    "median": 4500.0,
    "p75": 6162.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "dwelling": "condo_or_unit",
    "n": 78,
    "p25": 22000.0,
    "median": 39635.0,
    "p75": 65624.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "dwelling": "single_family_or_duplex",
    "n": 346,
    "p25": 30000.0,
    "median": 60000.0,
    "p75": 93620.0
  },
  {
    "job": "pool_new_construction",
    "dwelling": "condo_or_unit",
    "n": 97,
    "p25": 54574.0,
    "median": 79700.0,
    "p75": 126278.0
  },
  {
    "job": "pool_new_construction",
    "dwelling": "single_family_or_duplex",
    "n": 4864,
    "p25": 35000.0,
    "median": 60000.0,
    "p75": 100000.0
  },
  {
    "job": "roof_replacement",
    "dwelling": "condo_or_unit",
    "n": 2018,
    "p25": 11800.0,
    "median": 20264.0,
    "p75": 37000.0
  },
  {
    "job": "roof_replacement",
    "dwelling": "single_family_or_duplex",
    "n": 10500,
    "p25": 12611.0,
    "median": 20900.0,
    "p75": 43294.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "dwelling": "condo_or_unit",
    "n": 5510,
    "p25": 5968.0,
    "median": 11030.0,
    "p75": 19767.0
  },
  {
    "job": "shutters_doors_windows_combined",
    "dwelling": "single_family_or_duplex",
    "n": 8494,
    "p25": 7500.0,
    "median": 13881.0,
    "p75": 24074.0
  },
  {
    "job": "shutters_storm_protection",
    "dwelling": "condo_or_unit",
    "n": 901,
    "p25": 7200.0,
    "median": 11530.0,
    "p75": 18475.0
  },
  {
    "job": "shutters_storm_protection",
    "dwelling": "single_family_or_duplex",
    "n": 1716,
    "p25": 9539.0,
    "median": 14000.0,
    "p75": 19377.0
  },
  {
    "job": "solar",
    "dwelling": "condo_or_unit",
    "n": 82,
    "p25": 14187.0,
    "median": 21589.0,
    "p75": 32649.0
  },
  {
    "job": "solar",
    "dwelling": "single_family_or_duplex",
    "n": 2243,
    "p25": 15003.0,
    "median": 30542.0,
    "p75": 48149.0
  },
  {
    "job": "water_heater_replacement",
    "dwelling": "condo_or_unit",
    "n": 4490,
    "p25": 1531.0,
    "median": 1800.0,
    "p75": 2069.0
  },
  {
    "job": "water_heater_replacement",
    "dwelling": "single_family_or_duplex",
    "n": 876,
    "p25": 1818.0,
    "median": 2154.0,
    "p75": 3189.0
  },
  {
    "job": "windows_doors_only",
    "dwelling": "condo_or_unit",
    "n": 2183,
    "p25": 7400.0,
    "median": 13523.0,
    "p75": 24049.0
  },
  {
    "job": "windows_doors_only",
    "dwelling": "single_family_or_duplex",
    "n": 3186,
    "p25": 9005.0,
    "median": 17171.0,
    "p75": 30362.0
  }
];

export const PRICE_INDEX_BY_ZIP: PriceIndexZipRow[] = [
  {
    "job": "ac_replacement",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 261,
    "p25": 6730.0,
    "median": 7600.0,
    "p75": 8822.0
  },
  {
    "job": "ac_replacement",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 1795,
    "p25": 6741.0,
    "median": 7800.0,
    "p75": 9798.0
  },
  {
    "job": "ac_replacement",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 1835,
    "p25": 6998.0,
    "median": 8627.0,
    "p75": 11143.0
  },
  {
    "job": "ac_replacement",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 2939,
    "p25": 7450.0,
    "median": 9099.0,
    "p75": 11720.0
  },
  {
    "job": "ac_replacement",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 2453,
    "p25": 7000.0,
    "median": 8751.0,
    "p75": 11500.0
  },
  {
    "job": "ac_replacement",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 3169,
    "p25": 7400.0,
    "median": 9000.0,
    "p75": 12000.0
  },
  {
    "job": "ac_replacement",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 2484,
    "p25": 6613.0,
    "median": 7752.0,
    "p75": 9736.0
  },
  {
    "job": "ac_replacement",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 2480,
    "p25": 7000.0,
    "median": 8480.0,
    "p75": 10700.0
  },
  {
    "job": "ac_replacement",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 2324,
    "p25": 7000.0,
    "median": 8648.0,
    "p75": 11000.0
  },
  {
    "job": "ac_replacement",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 717,
    "p25": 4347.0,
    "median": 6804.0,
    "p75": 9528.0
  },
  {
    "job": "ac_replacement",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 432,
    "p25": 7400.0,
    "median": 9318.0,
    "p75": 12966.0
  },
  {
    "job": "ac_replacement",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 3646,
    "p25": 7464.0,
    "median": 9480.0,
    "p75": 12400.0
  },
  {
    "job": "ac_replacement",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 1900,
    "p25": 7495.0,
    "median": 9323.0,
    "p75": 12092.0
  },
  {
    "job": "ac_replacement",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 315,
    "p25": 8000.0,
    "median": 9800.0,
    "p75": 14415.0
  },
  {
    "job": "ac_replacement",
    "zip": "34139",
    "area": "Everglades City (34139)",
    "n": 12,
    "p25": 10246.0,
    "median": 11562.0,
    "p75": 12153.0
  },
  {
    "job": "ac_replacement",
    "zip": "34140",
    "area": "Goodland (34140)",
    "n": 23,
    "p25": 7000.0,
    "median": 7500.0,
    "p75": 9474.0
  },
  {
    "job": "ac_replacement",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 408,
    "p25": 6971.0,
    "median": 8778.0,
    "p75": 10748.0
  },
  {
    "job": "ac_replacement",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 33,
    "p25": 6750.0,
    "median": 7922.0,
    "p75": 8040.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 20,
    "p25": 6825.0,
    "median": 10500.0,
    "p75": 21100.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 170,
    "p25": 11000.0,
    "median": 15000.0,
    "p75": 21408.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 198,
    "p25": 12562.0,
    "median": 18750.0,
    "p75": 28818.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 185,
    "p25": 10000.0,
    "median": 15000.0,
    "p75": 25481.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 273,
    "p25": 14981.0,
    "median": 19560.0,
    "p75": 26500.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 346,
    "p25": 11152.0,
    "median": 17112.0,
    "p75": 25000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 441,
    "p25": 7900.0,
    "median": 13500.0,
    "p75": 17500.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 551,
    "p25": 6420.0,
    "median": 12000.0,
    "p75": 21182.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 1377,
    "p25": 9500.0,
    "median": 12584.0,
    "p75": 17000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 61,
    "p25": 10000.0,
    "median": 15000.0,
    "p75": 18180.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 202,
    "p25": 12000.0,
    "median": 15000.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 525,
    "p25": 12780.0,
    "median": 17587.0,
    "p75": 26325.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 1800,
    "p25": 7400.0,
    "median": 11875.0,
    "p75": 17608.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 45,
    "p25": 9000.0,
    "median": 11130.0,
    "p75": 20000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 839,
    "p25": 8800.0,
    "median": 11298.0,
    "p75": 15000.0
  },
  {
    "job": "aluminum_screen_enclosure",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 83,
    "p25": 3000.0,
    "median": 4799.0,
    "p75": 12536.0
  },
  {
    "job": "garage_door",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 60,
    "p25": 2481.0,
    "median": 3271.0,
    "p75": 4351.0
  },
  {
    "job": "garage_door",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 52,
    "p25": 2651.0,
    "median": 4268.0,
    "p75": 6226.0
  },
  {
    "job": "garage_door",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 72,
    "p25": 2694.0,
    "median": 4184.0,
    "p75": 6082.0
  },
  {
    "job": "garage_door",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 97,
    "p25": 2495.0,
    "median": 3676.0,
    "p75": 4983.0
  },
  {
    "job": "garage_door",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 113,
    "p25": 2815.0,
    "median": 4050.0,
    "p75": 5510.0
  },
  {
    "job": "garage_door",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 96,
    "p25": 1891.0,
    "median": 2036.0,
    "p75": 4682.0
  },
  {
    "job": "garage_door",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 49,
    "p25": 2461.0,
    "median": 3202.0,
    "p75": 4660.0
  },
  {
    "job": "garage_door",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 22,
    "p25": 2285.0,
    "median": 3226.0,
    "p75": 4102.0
  },
  {
    "job": "garage_door",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 20,
    "p25": 3325.0,
    "median": 4310.0,
    "p75": 5347.0
  },
  {
    "job": "garage_door",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 26,
    "p25": 2316.0,
    "median": 3354.0,
    "p75": 5192.0
  },
  {
    "job": "garage_door",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 75,
    "p25": 3870.0,
    "median": 4987.0,
    "p75": 8465.0
  },
  {
    "job": "garage_door",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 55,
    "p25": 3006.0,
    "median": 4500.0,
    "p75": 5818.0
  },
  {
    "job": "garage_door",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 10,
    "p25": 2488.0,
    "median": 4441.0,
    "p75": 4989.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 11,
    "p25": 41500.0,
    "median": 64000.0,
    "p75": 80500.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 28,
    "p25": 33750.0,
    "median": 64946.0,
    "p75": 93225.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 69,
    "p25": 33838.0,
    "median": 70000.0,
    "p75": 123619.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 32,
    "p25": 42500.0,
    "median": 79275.0,
    "p75": 96833.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 48,
    "p25": 22680.0,
    "median": 69374.0,
    "p75": 100000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 16,
    "p25": 33750.0,
    "median": 56000.0,
    "p75": 97456.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 29,
    "p25": 32000.0,
    "median": 57900.0,
    "p75": 75000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 26,
    "p25": 16250.0,
    "median": 39000.0,
    "p75": 66475.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 10,
    "p25": 25000.0,
    "median": 28000.0,
    "p75": 42992.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 15,
    "p25": 15000.0,
    "median": 35000.0,
    "p75": 51927.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 54,
    "p25": 35150.0,
    "median": 56000.0,
    "p75": 85000.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 58,
    "p25": 25000.0,
    "median": 55994.0,
    "p75": 88850.0
  },
  {
    "job": "pool_alteration_resurfacing",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 17,
    "p25": 18500.0,
    "median": 33059.0,
    "p75": 42000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 54,
    "p25": 50000.0,
    "median": 70000.0,
    "p75": 85000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 78,
    "p25": 50000.0,
    "median": 75000.0,
    "p75": 94750.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 108,
    "p25": 69500.0,
    "median": 96500.0,
    "p75": 119896.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 398,
    "p25": 55928.0,
    "median": 80000.0,
    "p75": 120000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 146,
    "p25": 77981.0,
    "median": 100000.0,
    "p75": 134211.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 177,
    "p25": 50000.0,
    "median": 84000.0,
    "p75": 110000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 291,
    "p25": 35000.0,
    "median": 58000.0,
    "p75": 93142.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 261,
    "p25": 35000.0,
    "median": 35000.0,
    "p75": 80000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 978,
    "p25": 35000.0,
    "median": 59050.0,
    "p75": 103982.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 56,
    "p25": 43750.0,
    "median": 64500.0,
    "p75": 99349.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 236,
    "p25": 25000.0,
    "median": 58650.0,
    "p75": 81125.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 255,
    "p25": 69000.0,
    "median": 100000.0,
    "p75": 129456.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 1256,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 90000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 53,
    "p25": 50000.0,
    "median": 86000.0,
    "p75": 149700.0
  },
  {
    "job": "pool_new_construction",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 521,
    "p25": 35000.0,
    "median": 50000.0,
    "p75": 95000.0
  },
  {
    "job": "pool_new_construction",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 81,
    "p25": 35000.0,
    "median": 55000.0,
    "p75": 92000.0
  },
  {
    "job": "roof_replacement",
    "zip": "34102",
    "area": "Naples (34102, downtown / south of downtown)",
    "n": 11,
    "p25": 9074.0,
    "median": 21012.0,
    "p75": 22000.0
  },
  {
    "job": "roof_replacement",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 170,
    "p25": 12000.0,
    "median": 16400.0,
    "p75": 21550.0
  },
  {
    "job": "roof_replacement",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 800,
    "p25": 13000.0,
    "median": 19770.0,
    "p75": 32300.0
  },
  {
    "job": "roof_replacement",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 527,
    "p25": 18000.0,
    "median": 38528.0,
    "p75": 64232.0
  },
  {
    "job": "roof_replacement",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 833,
    "p25": 14000.0,
    "median": 23302.0,
    "p75": 51687.0
  },
  {
    "job": "roof_replacement",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 889,
    "p25": 22875.0,
    "median": 38500.0,
    "p75": 55000.0
  },
  {
    "job": "roof_replacement",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 1099,
    "p25": 17000.0,
    "median": 32500.0,
    "p75": 62394.0
  },
  {
    "job": "roof_replacement",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 1083,
    "p25": 11500.0,
    "median": 17785.0,
    "p75": 24000.0
  },
  {
    "job": "roof_replacement",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 706,
    "p25": 10680.0,
    "median": 19900.0,
    "p75": 46851.0
  },
  {
    "job": "roof_replacement",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 731,
    "p25": 8300.0,
    "median": 10500.0,
    "p75": 35511.0
  },
  {
    "job": "roof_replacement",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 1147,
    "p25": 10985.0,
    "median": 15000.0,
    "p75": 20725.0
  },
  {
    "job": "roof_replacement",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 792,
    "p25": 11492.0,
    "median": 16500.0,
    "p75": 22916.0
  },
  {
    "job": "roof_replacement",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 1444,
    "p25": 28780.0,
    "median": 42000.0,
    "p75": 67825.0
  },
  {
    "job": "roof_replacement",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 1327,
    "p25": 12509.0,
    "median": 17800.0,
    "p75": 29938.0
  },
  {
    "job": "roof_replacement",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 159,
    "p25": 16764.0,
    "median": 26400.0,
    "p75": 62000.0
  },
  {
    "job": "roof_replacement",
    "zip": "34138",
    "area": "Chokoloskee (34138)",
    "n": 14,
    "p25": 4937.0,
    "median": 8250.0,
    "p75": 11525.0
  },
  {
    "job": "roof_replacement",
    "zip": "34139",
    "area": "Everglades City (34139)",
    "n": 17,
    "p25": 9300.0,
    "median": 13700.0,
    "p75": 18795.0
  },
  {
    "job": "roof_replacement",
    "zip": "34140",
    "area": "Goodland (34140)",
    "n": 15,
    "p25": 12450.0,
    "median": 14000.0,
    "p75": 21250.0
  },
  {
    "job": "roof_replacement",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 522,
    "p25": 8600.0,
    "median": 11000.0,
    "p75": 16887.0
  },
  {
    "job": "roof_replacement",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 229,
    "p25": 22000.0,
    "median": 45265.0,
    "p75": 65000.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 13,
    "p25": 5250.0,
    "median": 10950.0,
    "p75": 15310.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 81,
    "p25": 5006.0,
    "median": 6635.0,
    "p75": 10177.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 145,
    "p25": 7729.0,
    "median": 16950.0,
    "p75": 32000.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 167,
    "p25": 10182.0,
    "median": 15420.0,
    "p75": 25005.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 186,
    "p25": 7688.0,
    "median": 11446.0,
    "p75": 18683.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 297,
    "p25": 8254.0,
    "median": 14000.0,
    "p75": 24541.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 195,
    "p25": 7266.0,
    "median": 11000.0,
    "p75": 14286.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 240,
    "p25": 8875.0,
    "median": 11689.0,
    "p75": 15515.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 537,
    "p25": 10333.0,
    "median": 14626.0,
    "p75": 19000.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 21,
    "p25": 6841.0,
    "median": 10550.0,
    "p75": 19251.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 16,
    "p25": 7410.0,
    "median": 11225.0,
    "p75": 19666.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 313,
    "p25": 8560.0,
    "median": 13593.0,
    "p75": 20000.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 288,
    "p25": 9699.0,
    "median": 14328.0,
    "p75": 18050.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 18,
    "p25": 7340.0,
    "median": 15000.0,
    "p75": 32711.0
  },
  {
    "job": "shutters_storm_protection",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 95,
    "p25": 8976.0,
    "median": 11000.0,
    "p75": 14916.0
  },
  {
    "job": "solar",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 21,
    "p25": 19655.0,
    "median": 26861.0,
    "p75": 46957.0
  },
  {
    "job": "solar",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 140,
    "p25": 5603.0,
    "median": 23256.0,
    "p75": 36564.0
  },
  {
    "job": "solar",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 66,
    "p25": 4985.0,
    "median": 25311.0,
    "p75": 44800.0
  },
  {
    "job": "solar",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 73,
    "p25": 19614.0,
    "median": 40157.0,
    "p75": 60844.0
  },
  {
    "job": "solar",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 78,
    "p25": 5734.0,
    "median": 29551.0,
    "p75": 50652.0
  },
  {
    "job": "solar",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 93,
    "p25": 4972.0,
    "median": 21000.0,
    "p75": 39778.0
  },
  {
    "job": "solar",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 172,
    "p25": 7765.0,
    "median": 24710.0,
    "p75": 39481.0
  },
  {
    "job": "solar",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 218,
    "p25": 6577.0,
    "median": 31391.0,
    "p75": 48179.0
  },
  {
    "job": "solar",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 170,
    "p25": 12356.0,
    "median": 25955.0,
    "p75": 39847.0
  },
  {
    "job": "solar",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 222,
    "p25": 24987.0,
    "median": 41518.0,
    "p75": 57830.0
  },
  {
    "job": "solar",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 151,
    "p25": 23072.0,
    "median": 36120.0,
    "p75": 56944.0
  },
  {
    "job": "solar",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 189,
    "p25": 5970.0,
    "median": 29315.0,
    "p75": 51190.0
  },
  {
    "job": "solar",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 438,
    "p25": 17624.0,
    "median": 32923.0,
    "p75": 49459.0
  },
  {
    "job": "solar",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 18,
    "p25": 11795.0,
    "median": 27295.0,
    "p75": 35323.0
  },
  {
    "job": "solar",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 271,
    "p25": 20711.0,
    "median": 29655.0,
    "p75": 43946.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 68,
    "p25": 1549.0,
    "median": 1810.0,
    "p75": 1985.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 410,
    "p25": 1558.0,
    "median": 1800.0,
    "p75": 2100.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 337,
    "p25": 1616.0,
    "median": 1886.0,
    "p75": 2108.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 935,
    "p25": 1576.0,
    "median": 1900.0,
    "p75": 2361.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 412,
    "p25": 1567.0,
    "median": 1850.0,
    "p75": 2200.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 776,
    "p25": 1513.0,
    "median": 1819.0,
    "p75": 2200.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 834,
    "p25": 1536.0,
    "median": 1777.0,
    "p75": 2000.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 407,
    "p25": 1650.0,
    "median": 1866.0,
    "p75": 2207.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 315,
    "p25": 1658.0,
    "median": 1916.0,
    "p75": 2204.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 137,
    "p25": 1400.0,
    "median": 1400.0,
    "p75": 1840.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 29,
    "p25": 1791.0,
    "median": 2000.0,
    "p75": 2342.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 425,
    "p25": 1670.0,
    "median": 1917.0,
    "p75": 2240.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 211,
    "p25": 1679.0,
    "median": 1971.0,
    "p75": 2345.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 35,
    "p25": 1500.0,
    "median": 1654.0,
    "p75": 2062.0
  },
  {
    "job": "water_heater_replacement",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 29,
    "p25": 1975.0,
    "median": 2234.0,
    "p75": 2628.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34103",
    "area": "Naples (34103, Park Shore / Moorings area)",
    "n": 46,
    "p25": 9074.0,
    "median": 13541.0,
    "p75": 18558.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34104",
    "area": "Naples (34104)",
    "n": 442,
    "p25": 7724.0,
    "median": 12900.0,
    "p75": 22510.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34105",
    "area": "Naples (34105)",
    "n": 394,
    "p25": 8456.0,
    "median": 16610.0,
    "p75": 28975.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34108",
    "area": "North Naples (34108)",
    "n": 502,
    "p25": 9336.0,
    "median": 18317.0,
    "p75": 43797.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34109",
    "area": "North Naples (34109)",
    "n": 477,
    "p25": 9781.0,
    "median": 20156.0,
    "p75": 37000.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34110",
    "area": "North Naples (34110)",
    "n": 564,
    "p25": 8369.0,
    "median": 15342.0,
    "p75": 28309.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34112",
    "area": "East Naples (34112)",
    "n": 538,
    "p25": 6581.0,
    "median": 12945.0,
    "p75": 21000.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34113",
    "area": "East Naples (34113)",
    "n": 369,
    "p25": 6965.0,
    "median": 12000.0,
    "p75": 21000.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34114",
    "area": "East Naples / south Collier (34114)",
    "n": 279,
    "p25": 7099.0,
    "median": 13454.0,
    "p75": 23902.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34116",
    "area": "Golden Gate (34116)",
    "n": 232,
    "p25": 8487.0,
    "median": 14552.0,
    "p75": 20000.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34117",
    "area": "Golden Gate (34117)",
    "n": 169,
    "p25": 10500.0,
    "median": 18230.0,
    "p75": 29521.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34119",
    "area": "North Naples (34119)",
    "n": 650,
    "p25": 9500.0,
    "median": 17505.0,
    "p75": 30120.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34120",
    "area": "Golden Gate Estates (34120)",
    "n": 416,
    "p25": 9172.0,
    "median": 16266.0,
    "p75": 26040.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34134",
    "area": "Bonita Springs, Collier portion (34134)",
    "n": 62,
    "p25": 10100.0,
    "median": 15456.0,
    "p75": 34000.0
  },
  {
    "job": "windows_doors_only",
    "zip": "34142",
    "area": "Immokalee / Ave Maria (34142)",
    "n": 68,
    "p25": 6837.0,
    "median": 12625.0,
    "p75": 20482.0
  },
  {
    "job": "windows_doors_only",
    "zip": "Unassigned",
    "area": "Unassigned",
    "n": 151,
    "p25": 15866.0,
    "median": 44000.0,
    "p75": 60267.0
  }
];

export const PRICE_INDEX_DISPLAY_JOBS = [
  "ac_replacement",
  "roof_replacement",
  "water_heater_replacement",
  "pool_new_construction",
  "pool_alteration_resurfacing",
  "windows_doors_only",
  "shutters_storm_protection",
  "aluminum_screen_enclosure",
  "garage_door",
  "solar",
] as const;

export type PriceIndexDisplayJob = (typeof PRICE_INDEX_DISPLAY_JOBS)[number];

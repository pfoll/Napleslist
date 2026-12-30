import {
  PRICE_INDEX_AREA_PAGES,
  type PriceIndexAreaPage,
  getPriceIndexAreaPage,
  listPriceIndexAreaPages,
  priceIndexAreaPageParams,
} from "@/data/price-index-area-pages-v1";
import { PRICE_INDEX_META } from "@/data/price-index-v1";
import {
  formatDeclaredDollars,
  formatPermitCount,
} from "@/lib/price-index";
import { absoluteUrl } from "@/lib/seo";
import { vendorsInCategory } from "@/lib/category-slug";
import { getNeighborhood } from "@/data/neighborhoods";
import {
  selectNeighborhoodVendors,
  vendorMentionsNeighborhood,
} from "@/lib/neighborhood-match";
import type { Vendor } from "@/lib/types";

export {
  getPriceIndexAreaPage,
  listPriceIndexAreaPages,
  priceIndexAreaPageParams,
  PRICE_INDEX_AREA_PAGES,
};
export type { PriceIndexAreaPage };

const FLAT_PCT = 1.5;
const NEAR_COUNTY_PCT = 3;

export type AreaVsCounty = "above" | "below" | "near";
export type YoYDirection = "up" | "down" | "flat" | "missing";
export type SampleBucket = "modest" | "solid" | "large" | "veryLarge";

export function areaVsCounty(page: PriceIndexAreaPage): AreaVsCounty {
  if (page.countyMedian <= 0) return "near";
  const pct = ((page.median - page.countyMedian) / page.countyMedian) * 100;
  if (Math.abs(pct) <= NEAR_COUNTY_PCT) return "near";
  return pct > 0 ? "above" : "below";
}

export function yoyDirection(page: PriceIndexAreaPage): YoYDirection {
  if (page.priorMedian == null || page.priorN == null || page.priorN < 10) {
    return "missing";
  }
  if (page.priorMedian <= 0) return "missing";
  const pct = ((page.median - page.priorMedian) / page.priorMedian) * 100;
  if (Math.abs(pct) <= FLAT_PCT) return "flat";
  return pct > 0 ? "up" : "down";
}

export function yoyPct(page: PriceIndexAreaPage): number | null {
  if (page.priorMedian == null || page.priorMedian <= 0) return null;
  if (page.priorN == null || page.priorN < 10) return null;
  return ((page.median - page.priorMedian) / page.priorMedian) * 100;
}

export function sampleBucket(n: number): SampleBucket {
  if (n >= 1000) return "veryLarge";
  if (n >= 500) return "large";
  if (n >= 100) return "solid";
  return "modest";
}

function hashKey(page: PriceIndexAreaPage): number {
  const input = `${page.areaSlug}:${page.jobSlug}`;
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function buildAreaPageIntro(page: PriceIndexAreaPage): string {
  const vs = areaVsCounty(page);
  const yoy = yoyDirection(page);
  const bucket = sampleBucket(page.n);
  const seed = hashKey(page);
  const pageIndex = PRICE_INDEX_AREA_PAGES.findIndex(
    (row) => row.path === page.path,
  );
  const median = formatDeclaredDollars(page.median);
  const county = formatDeclaredDollars(page.countyMedian);
  const iqr = `${formatDeclaredDollars(page.p25)} to ${formatDeclaredDollars(page.p75)}`;
  const count = formatPermitCount(page.n);
  const job = page.jobLabel.toLowerCase();
  const area = page.areaLabel;
  const pct = yoyPct(page);
  const pctAbs = pct == null ? null : Math.abs(pct).toFixed(1);
  const prior =
    page.priorMedian == null ? null : formatDeclaredDollars(page.priorMedian);
  const countyGap =
    page.countyMedian > 0
      ? Math.abs(((page.median - page.countyMedian) / page.countyMedian) * 100).toFixed(1)
      : null;

  const yoyClause =
    yoy === "up" && pctAbs && prior
      ? `the prior-year median declared value was ${prior}, so the local reading is up ${pctAbs}%`
      : yoy === "down" && pctAbs && prior
        ? `the prior-year median declared value was ${prior}, so the local reading is down ${pctAbs}%`
        : yoy === "flat" && pctAbs && prior
          ? `the prior-year median declared value was ${prior}, so the local reading is essentially unchanged (${pct != null && pct > 0 ? "+" : ""}${pctAbs}%)`
          : `a prior-year median is not shown because ${page.priorWindowLabel} did not meet the permit floor for ${area} ${job}`;

  const sampleClause =
    bucket === "veryLarge"
      ? `Dense volume: ${count} permits`
      : bucket === "large"
        ? `Large volume: ${count} permits`
        : bucket === "solid"
          ? `Solid volume: ${count} permits`
          : `Modest volume: ${count} permits`;

  const templates = [
    `${area} snapshot for ${job}: median declared value ${median}; middle half ${iqr}; ${sampleClause} in ${page.windowLabel}. Versus the countywide ${county} median, this area is ${vs}${countyGap ? ` by about ${countyGap}%` : ""}. Also, ${yoyClause}. Source records are Collier County issued permits for unincorporated areas only; declared value is not an invoice.`,
    `What did ${job} permits declare in ${area}? ${median} at the median, ${iqr} across the middle half, drawn from ${count} filings dated ${page.windowLabel}. Unincorporated Collier County as a whole posted ${county}. ${yoyClause[0]!.toUpperCase()}${yoyClause.slice(1)}. City of Naples and Marco Island run separate permitting and are outside this cell.`,
    `Permit-file reading for ${area} ${job} work stays factual: ${median} median declared value on ${count} permits, with ${iqr} covering the middle half of ${page.windowLabel}. County context is ${county}${countyGap ? ` (${countyGap}% ${vs === "near" ? "apart" : vs})` : ""}. Trend note: ${yoyClause}. Naples List labels these as median declared values only.`,
    `If you are pricing ${job} in ${area}, start with the issued-permit median of ${median} (${page.windowLabel}). The middle half landed at ${iqr}. ${sampleClause}. Against countywide ${county}, ${area} looks ${vs}. ${yoyClause[0]!.toUpperCase()}${yoyClause.slice(1)}. Declared value equals the amount written on the permit application.`,
    `${count} ${job} permits in ${area} produced a ${median} median declared value and an ${iqr} middle half for ${page.windowLabel}. That compares with ${county} across unincorporated Collier County. Trend: ${yoyClause}. These pages omit painting, mold, and water-damage jobs because those trades are not in the permit file.`,
    `County files place ${area} ${job} at ${median} median declared value. Spread: ${iqr}. Sample: ${count}. Window: ${page.windowLabel}. Countywide anchor: ${county}. ${yoyClause[0]!.toUpperCase()}${yoyClause.slice(1)}. Coverage label remains unincorporated Collier County.`,
    `Relative standing: ${area} ${job} median declared value ${median} is ${vs} the ${county} county figure${countyGap ? ` (gap about ${countyGap}%)` : ""}. Inside the area, the middle half is ${iqr} on ${count} permits from ${page.windowLabel}. ${yoyClause[0]!.toUpperCase()}${yoyClause.slice(1)}. Not an invoice, not a contractor quote.`,
    `Compiled for ${area} alone, ${job} shows ${median} median declared value and ${iqr} as the middle half (${count} permits, ${page.windowLabel}). Cross-check: county median ${county}. ${yoyClause[0]!.toUpperCase()}${yoyClause.slice(1)}. Methodology lives on the main Naples Home Price Index page.`,
  ];

  const templateIndex = Math.abs(pageIndex + seed) % templates.length;
  return templates[templateIndex]!;
}

export function buildAreaPageFaqs(
  page: PriceIndexAreaPage,
): Array<{ question: string; answer: string }> {
  const median = formatDeclaredDollars(page.median);
  const county = formatDeclaredDollars(page.countyMedian);
  const iqr = `${formatDeclaredDollars(page.p25)} to ${formatDeclaredDollars(page.p75)}`;
  const count = formatPermitCount(page.n);
  const job = page.jobLabel.toLowerCase();
  const pct = yoyPct(page);
  const yoyAnswer =
    pct == null
      ? `A year-over-year change is not published for ${page.areaLabel} ${job} because the prior window (${page.priorWindowLabel}) did not meet the minimum permit count.`
      : `The median declared value moved ${pct > 0 ? "+" : ""}${pct.toFixed(1)}% versus ${page.priorWindowLabel}, when the prior median declared value was ${formatDeclaredDollars(page.priorMedian!)}.`;

  return [
    {
      question: `What was the median declared value for ${job} permits in ${page.areaLabel}?`,
      answer: `Over ${page.windowLabel}, the median declared value for residential ${job} permits in ${page.areaLabel} was ${median}, based on ${count} permits in unincorporated Collier County. The middle half ran ${iqr}.`,
    },
    {
      question: `How does ${page.areaLabel} compare with the Collier County median for ${job}?`,
      answer: `The ${page.areaLabel} median declared value was ${median}, while the unincorporated Collier County median for the same job and window was ${county}.`,
    },
    {
      question: `Did ${page.areaLabel} ${job} declared values change from the prior year?`,
      answer: yoyAnswer,
    },
  ];
}

export function areaPageDatasetJsonLd(page: PriceIndexAreaPage) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Naples Home Price Index: ${page.jobLabel} in ${page.areaLabel}`,
    description: `Median and interquartile range of declared permit values for residential ${page.jobLabel.toLowerCase()} in ${page.areaLabel}, unincorporated Collier County, Florida, for ${page.windowLabel}. Compiled by Naples List from Collier County issued building permit records.`,
    url: absoluteUrl(page.path),
    license: PRICE_INDEX_META.license,
    isAccessibleForFree: true,
    creator: {
      "@type": "Organization",
      name: "Naples List",
      url: "https://napleslist.com",
    },
    spatialCoverage: {
      "@type": "Place",
      name: `${page.areaLabel}, Unincorporated Collier County, Florida`,
    },
    temporalCoverage: "2025-12/2026-11",
    dateModified: PRICE_INDEX_META.dateModified,
    measurementTechnique: PRICE_INDEX_META.measurementTechnique,
    isBasedOn: {
      "@type": "Dataset",
      name: "Collier County Issued Building Permits, monthly reports",
      url: PRICE_INDEX_META.sourcePage,
    },
    variableMeasured: [
      { "@type": "PropertyValue", name: "Median declared value" },
      { "@type": "PropertyValue", name: "25th percentile declared value" },
      { "@type": "PropertyValue", name: "75th percentile declared value" },
      { "@type": "PropertyValue", name: "Permit count" },
    ],
  };
}

export function introShingleSet(intro: string, size = 5): Set<string> {
  const words = intro
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const set = new Set<string>();
  if (words.length < size) {
    set.add(words.join(" "));
    return set;
  }
  for (let i = 0; i <= words.length - size; i += 1) {
    set.add(words.slice(i, i + size).join(" "));
  }
  return set;
}

/** Jaccard overlap on 5-word shingles so shared boilerplate alone does not dominate. */
export function introOverlapRatio(a: string, b: string): number {
  const setA = introShingleSet(a);
  const setB = introShingleSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const shingle of setA) {
    if (setB.has(shingle)) shared += 1;
  }
  const union = setA.size + setB.size - shared;
  return shared / union;
}

export function selectAreaPageVendors(
  page: PriceIndexAreaPage,
  vendors: Vendor[],
  limit = 6,
): Vendor[] {
  if (!page.categoryName) {
    return [];
  }
  const inTrade = vendorsInCategory(vendors, page.categoryName);
  if (page.neighborhoodSlug) {
    const neighborhood = getNeighborhood(page.neighborhoodSlug);
    if (neighborhood) {
      return selectNeighborhoodVendors(inTrade, neighborhood, Math.max(8, limit)).slice(
        0,
        limit,
      );
    }
  }

  const needles = [
    page.areaLabel,
    ...page.areaLabel.split(/\s+and\s+|\s*\/\s*|\(/).map((part) =>
      part.replace(/\)/g, "").trim(),
    ),
  ].filter((part) => part.length > 3);

  const ranked = [...inTrade].sort((a, b) => {
    const aHit = needles.some((needle) => vendorMentionsNeighborhood(a, needle))
      ? 0
      : 1;
    const bHit = needles.some((needle) => vendorMentionsNeighborhood(b, needle))
      ? 0
      : 1;
    return aHit - bHit || a.displayName.localeCompare(b.displayName);
  });
  return ranked.slice(0, limit);
}

export function pagesForCategorySlug(categorySlug: string): PriceIndexAreaPage[] {
  return PRICE_INDEX_AREA_PAGES.filter((page) => page.categorySlug === categorySlug);
}

export function pagesForJobKey(jobKey: string): PriceIndexAreaPage[] {
  return PRICE_INDEX_AREA_PAGES.filter((page) => page.jobKey === jobKey);
}

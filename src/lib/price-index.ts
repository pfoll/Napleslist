import {
  PRICE_INDEX_BY_AREA,
  PRICE_INDEX_BY_DWELLING,
  PRICE_INDEX_BY_QUARTER,
  PRICE_INDEX_BY_YEAR,
  PRICE_INDEX_BY_ZIP,
  PRICE_INDEX_DISPLAY_JOBS,
  PRICE_INDEX_JOB_LABELS,
  PRICE_INDEX_META,
  PRICE_INDEX_MIN_CELL_N,
  PRICE_INDEX_SHORT_LABELS,
  PRICE_INDEX_TRAILING_12M,
  type PriceIndexDisplayJob,
  type PriceIndexQuarterRow,
  type PriceIndexStats,
} from "@/data/price-index-v1";

export const PRICE_INDEX_NOT_ENOUGH = "not enough permits";

export type PriceIndexPublishedStats = {
  n: number;
  p25: number;
  median: number;
  p75: number;
};

export type PriceIndexCell =
  | { ok: true; stats: PriceIndexPublishedStats }
  | { ok: false; reason: typeof PRICE_INDEX_NOT_ENOUGH };

export function isPriceIndexDisplayJob(job: string): job is PriceIndexDisplayJob {
  return (PRICE_INDEX_DISPLAY_JOBS as readonly string[]).includes(job);
}

export function shortJobLabel(job: string): string {
  return PRICE_INDEX_SHORT_LABELS[job] ?? PRICE_INDEX_JOB_LABELS[job] ?? job;
}

export function jobAnchorId(job: string): string {
  return job.replaceAll("_", "-");
}

export function formatDeclaredDollars(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatPermitCount(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

function publishedStats(stats: PriceIndexStats): PriceIndexPublishedStats | null {
  if (stats.n < PRICE_INDEX_MIN_CELL_N) return null;
  if (stats.p25 == null || stats.median == null || stats.p75 == null) return null;
  return {
    n: stats.n,
    p25: stats.p25,
    median: stats.median,
    p75: stats.p75,
  };
}

export function suppressLowN(stats: PriceIndexStats | null | undefined): PriceIndexCell {
  if (!stats) return { ok: false, reason: PRICE_INDEX_NOT_ENOUGH };
  const published = publishedStats(stats);
  if (!published) return { ok: false, reason: PRICE_INDEX_NOT_ENOUGH };
  return { ok: true, stats: published };
}

export function formatMedianCell(stats: PriceIndexStats | null | undefined): string {
  const cell = suppressLowN(stats);
  if (!cell.ok) return PRICE_INDEX_NOT_ENOUGH;
  return formatDeclaredDollars(cell.stats.median);
}

export function formatIqrCell(stats: PriceIndexStats | null | undefined): string {
  const cell = suppressLowN(stats);
  if (!cell.ok) return PRICE_INDEX_NOT_ENOUGH;
  return `${formatDeclaredDollars(cell.stats.p25)} to ${formatDeclaredDollars(cell.stats.p75)}`;
}

export function formatCountCell(stats: PriceIndexStats | null | undefined): string {
  const cell = suppressLowN(stats);
  if (!cell.ok) return PRICE_INDEX_NOT_ENOUGH;
  return formatPermitCount(cell.stats.n);
}

export function yearOverYearChange(job: string): {
  label: string;
  pct: number | null;
  from: number | null;
  to: number | null;
} {
  const rows = PRICE_INDEX_BY_YEAR.filter((row) => row.job === job);
  const y2025 = rows.find((row) => row.year === 2025);
  const y2026 = rows.find((row) => row.year === 2026);
  const from = y2025 ? publishedStats(y2025) : null;
  const to = y2026 ? publishedStats(y2026) : null;
  if (!from || !to || from.median <= 0) {
    return { label: PRICE_INDEX_NOT_ENOUGH, pct: null, from: null, to: null };
  }
  const pct = ((to.median - from.median) / from.median) * 100;
  const sign = pct > 0 ? "+" : "";
  return {
    label: `${sign}${pct.toFixed(1)}% (2025 to 2026)`,
    pct,
    from: from.median,
    to: to.median,
  };
}

export function trailingRowForJob(job: string) {
  return PRICE_INDEX_TRAILING_12M.find((row) => row.job === job) ?? null;
}

export function quartersForJob(job: string): PriceIndexQuarterRow[] {
  return PRICE_INDEX_BY_QUARTER.filter((row) => row.job === job).sort((a, b) =>
    a.quarter.localeCompare(b.quarter),
  );
}

export function areasForJob(job: string) {
  return PRICE_INDEX_BY_AREA.filter((row) => row.job === job).sort((a, b) =>
    a.areaGroup.localeCompare(b.areaGroup),
  );
}

export function zipsForJob(job: string) {
  return PRICE_INDEX_BY_ZIP.filter((row) => row.job === job).sort((a, b) =>
    a.zip.localeCompare(b.zip),
  );
}

export function dwellingsForJob(job: string) {
  return PRICE_INDEX_BY_DWELLING.filter((row) => row.job === job);
}

export function dwellingLabel(value: string): string {
  if (value === "condo_or_unit") return "Condo / unit";
  if (value === "single_family_or_duplex") return "Single-family / duplex";
  return value;
}

export function isIncompleteQuarter(quarter: string): boolean {
  return quarter in PRICE_INDEX_META.incompleteQuarters;
}

export function incompleteQuarterNote(quarter: string): string | null {
  const notes = PRICE_INDEX_META.incompleteQuarters as Record<string, string>;
  return notes[quarter] ?? null;
}

export function displayJobRows() {
  return PRICE_INDEX_DISPLAY_JOBS.map((job) => {
    const trailing = trailingRowForJob(job);
    const cell = suppressLowN(trailing ?? undefined);
    const yoy = yearOverYearChange(job);
    return {
      job,
      shortLabel: shortJobLabel(job),
      fullLabel: PRICE_INDEX_JOB_LABELS[job] ?? job,
      anchor: jobAnchorId(job),
      cell,
      yoy,
      trailing,
    };
  });
}

/** Every stats object that the price-index UI is allowed to render as a number. */
export function renderedPriceIndexStats(): PriceIndexPublishedStats[] {
  const rows: PriceIndexPublishedStats[] = [];
  const maybePush = (stats: PriceIndexStats | null | undefined) => {
    if (!stats) return;
    const published = publishedStats(stats);
    if (published) rows.push(published);
  };
  for (const job of PRICE_INDEX_DISPLAY_JOBS) {
    maybePush(trailingRowForJob(job));
    for (const row of PRICE_INDEX_BY_YEAR.filter((r) => r.job === job)) maybePush(row);
    for (const row of quartersForJob(job)) maybePush(row);
    for (const row of areasForJob(job)) maybePush(row);
    for (const row of zipsForJob(job)) maybePush(row);
    for (const row of dwellingsForJob(job)) maybePush(row);
  }
  return rows;
}

export function priceIndexDatasetJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Naples Home Price Index",
    description:
      "Median and interquartile range of declared permit values for residential home-service jobs in unincorporated Collier County, Florida, by job type, quarter and ZIP code. Compiled by Naples List from Collier County issued building permit records.",
    url: "https://napleslist.com/price-index",
    keywords: [
      "Naples",
      "Collier County",
      "home improvement cost",
      "building permits",
      "AC replacement cost",
      "roof replacement cost",
      "median declared value",
    ],
    license: PRICE_INDEX_META.license,
    isAccessibleForFree: true,
    creator: {
      "@type": "Organization",
      name: "Naples List",
      url: "https://napleslist.com",
    },
    spatialCoverage: {
      "@type": "Place",
      name: "Unincorporated Collier County, Florida",
    },
    temporalCoverage: PRICE_INDEX_META.temporalCoverage,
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
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl:
          "https://napleslist.com/price-index/data/naples-home-price-index-v1-summary.csv",
      },
    ],
  };
}

export type PriceIndexChartPoint = {
  quarter: string;
  median: number;
  p25: number;
  p75: number;
  n: number;
  incomplete: boolean;
};

export function chartPointsForJob(job: string): PriceIndexChartPoint[] {
  const points: PriceIndexChartPoint[] = [];
  for (const row of quartersForJob(job)) {
    const published = publishedStats(row);
    if (!published) continue;
    points.push({
      quarter: row.quarter,
      median: published.median,
      p25: published.p25,
      p75: published.p75,
      n: published.n,
      incomplete: isIncompleteQuarter(row.quarter),
    });
  }
  return points;
}

export function buildPriceIndexChartSvg(options: {
  job: string;
  width?: number;
  height?: number;
  credit?: boolean;
}): string {
  const width = options.width ?? 640;
  const height = options.height ?? 360;
  const points = chartPointsForJob(options.job);
  const label = shortJobLabel(options.job);
  const pad = { top: 36, right: 24, bottom: options.credit ? 72 : 48, left: 64 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  if (points.length < 2) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Not enough quarterly data for ${escapeXml(label)}">
  <rect width="100%" height="100%" fill="#f7f1e6"/>
  <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#4d5a5e" font-family="Georgia, serif" font-size="16">${escapeXml(PRICE_INDEX_NOT_ENOUGH)}</text>
</svg>`;
  }

  const maxY = Math.max(...points.map((p) => p.p75)) * 1.08;
  const minY = Math.min(...points.map((p) => p.p25)) * 0.92;
  const spanY = Math.max(maxY - minY, 1);
  const xAt = (i: number) => pad.left + (innerW * i) / (points.length - 1);
  const yAt = (v: number) => pad.top + innerH * (1 - (v - minY) / spanY);

  const bandPath = [
    ...points.map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p.p75).toFixed(1)}`),
    ...[...points]
      .reverse()
      .map((p, i) => `L ${xAt(points.length - 1 - i).toFixed(1)} ${yAt(p.p25).toFixed(1)}`),
    "Z",
  ].join(" ");

  const medianPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xAt(i).toFixed(1)} ${yAt(p.median).toFixed(1)}`)
    .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minY + spanY * (1 - t));
  const tickEls = yTicks
    .map((v) => {
      const y = yAt(v);
      return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" stroke="#d9d0c2" stroke-width="1"/>
    <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#4d5a5e" font-family="system-ui,sans-serif" font-size="11">${escapeXml(formatDeclaredDollars(v))}</text>`;
    })
    .join("\n");

  const xLabels = points
    .map((p, i) => {
      if (i % 2 !== 0 && i !== points.length - 1) return "";
      const mark = p.incomplete ? "*" : "";
      return `<text x="${xAt(i).toFixed(1)}" y="${height - pad.bottom + 18}" text-anchor="middle" fill="#4d5a5e" font-family="system-ui,sans-serif" font-size="10">${escapeXml(p.quarter)}${mark}</text>`;
    })
    .join("\n");

  const dots = points
    .map((p, i) => {
      const fill = p.incomplete ? "#9a6b2f" : "#0e5664";
      return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(p.median).toFixed(1)}" r="3.5" fill="${fill}"/>`;
    })
    .join("\n");

  const credit = options.credit
    ? `<text x="${pad.left}" y="${height - 18}" fill="#4d5a5e" font-family="system-ui,sans-serif" font-size="11">Source: Naples Home Price Index by Naples List · napleslist.com/price-index</text>`
    : "";

  const caption = `Quarterly median declared value, ${label}, unincorporated Collier County`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(caption)}">
  <rect width="100%" height="100%" fill="#f7f1e6"/>
  <text x="${pad.left}" y="22" fill="#1f2a2e" font-family="Georgia, serif" font-size="16">${escapeXml(caption)}</text>
  ${tickEls}
  <path d="${bandPath}" fill="#0e5664" fill-opacity="0.14"/>
  <path d="${medianPath}" fill="none" stroke="#0e5664" stroke-width="2.5"/>
  ${dots}
  ${xLabels}
  <text x="${pad.left}" y="${height - pad.bottom + 34}" fill="#4d5a5e" font-family="system-ui,sans-serif" font-size="10">* Incomplete or partial quarter. Middle half shown as shaded band.</text>
  ${credit}
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export const PRICE_INDEX_RELATED_LINKS = [
  {
    job: "ac_replacement",
    categoryHref: "/services/category/hvac",
    categoryLabel: "HVAC category",
    guides: [
      { href: "/guides/ac-repair-hvac-service-cost", label: "AC repair and HVAC service cost guide" },
      { href: "/guides/5000-ac-rule-naples-florida", label: "$5,000 AC rule guide" },
    ],
  },
  {
    job: "pool_new_construction",
    categoryHref: "/services/category/pool",
    categoryLabel: "Pool category",
    guides: [
      { href: "/guides/pool-service-repair-cost", label: "Pool service and repair cost guide" },
    ],
  },
  {
    job: "windows_doors_only",
    categoryHref: "/services/category/impact-windows-doors",
    categoryLabel: "Impact windows and doors category",
    guides: [
      { href: "/guides/impact-windows-doors-cost", label: "Impact windows and doors cost guide" },
    ],
  },
  {
    job: "shutters_storm_protection",
    categoryHref: "/services/category/hurricane-shutters",
    categoryLabel: "Hurricane shutters category",
    guides: [
      { href: "/guides/hurricane-shutters-cost", label: "Hurricane shutters cost guide" },
    ],
  },
  {
    job: "water_heater_replacement",
    categoryHref: "/services/category/plumbing",
    categoryLabel: "Plumbing category",
    guides: [
      { href: "/guides/plumbing-water-heater-cost", label: "Plumbing and water heater cost guide" },
    ],
  },
  {
    job: "roof_replacement",
    categoryHref: "/services/category/roofing",
    categoryLabel: "Roofing category",
    guides: [
      {
        href: "/guides/roof-repair-hurricane-inspection-cost",
        label: "Roof repair and hurricane inspection cost guide",
      },
    ],
  },
] as const;

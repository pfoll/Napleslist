import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  PRICE_INDEX_BY_AREA,
  PRICE_INDEX_BY_DWELLING,
  PRICE_INDEX_BY_QUARTER,
  PRICE_INDEX_BY_YEAR,
  PRICE_INDEX_BY_ZIP,
  PRICE_INDEX_DISPLAY_JOBS,
  PRICE_INDEX_META,
  PRICE_INDEX_MIN_CELL_N,
  PRICE_INDEX_TRAILING_12M,
} from "@/data/price-index-v1";
import {
  PRICE_INDEX_NOT_ENOUGH,
  buildPriceIndexChartSvg,
  displayJobRows,
  formatMedianCell,
  priceIndexDatasetJsonLd,
  renderedPriceIndexStats,
  suppressLowN,
  trailingRowForJob,
} from "@/lib/price-index";
import { seedVendors } from "@/data/vendors";
import { buildLlmsFullTxt, buildLlmsTxt, LLMS_PRICE_INDEX_ENTRIES } from "@/lib/llms";
import { buildSitemapEntries } from "@/lib/seo";
import { sitemapPathsMissingInbound } from "@/lib/sitemap-inbound-links";
import { sanitizePublicVendor } from "@/lib/vendor-sanitize";

describe("Naples Home Price Index", () => {
  it("suppresses any cell with n below the minimum as not enough permits", () => {
    assert.equal(PRICE_INDEX_MIN_CELL_N, 10);
    assert.equal(PRICE_INDEX_META.minCellN, 10);
    const low = suppressLowN({ n: 9, p25: 1, median: 2, p75: 3 });
    assert.equal(low.ok, false);
    if (!low.ok) assert.equal(low.reason, PRICE_INDEX_NOT_ENOUGH);
    assert.equal(formatMedianCell({ n: 2, p25: 1, median: 2, p75: 3 }), PRICE_INDEX_NOT_ENOUGH);
    const ok = suppressLowN({ n: 10, p25: 1, median: 2, p75: 3 });
    assert.equal(ok.ok, true);
  });

  it("never renders a numeric cell with n below 10", () => {
    for (const stats of renderedPriceIndexStats()) {
      assert.ok(
        stats.n >= PRICE_INDEX_MIN_CELL_N,
        `rendered cell has n=${stats.n} below minimum ${PRICE_INDEX_MIN_CELL_N}`,
      );
    }
    for (const row of displayJobRows()) {
      if (row.cell.ok) {
        assert.ok(row.cell.stats.n >= PRICE_INDEX_MIN_CELL_N);
      } else {
        assert.equal(row.cell.reason, PRICE_INDEX_NOT_ENOUGH);
      }
    }
  });

  it("matches trailing-12-month headline medians from the compiled release", () => {
    const expected: Record<string, number> = {
      ac_replacement: 9214,
      roof_replacement: 20900,
      water_heater_replacement: 1978,
      pool_new_construction: 68378,
      windows_doors_only: 15520,
      shutters_storm_protection: 13894,
    };
    for (const [job, median] of Object.entries(expected)) {
      const row = trailingRowForJob(job);
      assert.ok(row, job);
      assert.equal(row!.median, median);
      assert.ok(row!.n >= PRICE_INDEX_MIN_CELL_N);
      assert.equal(typeof row!.median, "number");
      assert.equal(typeof row!.p25, "number");
      assert.equal(typeof row!.p75, "number");
    }
  });

  it("keeps aggregated modules free of record-level identifiers", () => {
    const blob = [
      JSON.stringify(PRICE_INDEX_TRAILING_12M),
      JSON.stringify(PRICE_INDEX_BY_YEAR),
      JSON.stringify(PRICE_INDEX_BY_QUARTER),
      JSON.stringify(PRICE_INDEX_BY_AREA),
      JSON.stringify(PRICE_INDEX_BY_DWELLING),
      JSON.stringify(PRICE_INDEX_BY_ZIP),
    ].join("\n");
    for (const bad of [
      "PRAR20",
      "PRRF20",
      "Onyx",
      "Briarwood",
      "gmail",
      "Elevate",
      "Palazzo",
      "Ledgewood",
    ]) {
      assert.equal(blob.includes(bad), false, `leaked token: ${bad}`);
    }
    const summary = readFileSync(
      "public/price-index/data/naples-home-price-index-v1-summary.csv",
      "utf8",
    );
    for (const bad of ["PRAR20", "Onyx", "gmail", "Elevate"]) {
      assert.equal(summary.includes(bad), false, `summary CSV leaked ${bad}`);
    }
    assert.equal(summary.includes("median"), true);
  });

  it("publishes no p25, median, or p75 when n is below 10", () => {
    const tables = [
      PRICE_INDEX_TRAILING_12M,
      PRICE_INDEX_BY_YEAR,
      PRICE_INDEX_BY_QUARTER,
      PRICE_INDEX_BY_AREA,
      PRICE_INDEX_BY_DWELLING,
      PRICE_INDEX_BY_ZIP,
    ];
    let moduleLow = 0;
    for (const table of tables) {
      for (const row of table) {
        if (row.n >= PRICE_INDEX_MIN_CELL_N) continue;
        moduleLow += 1;
        assert.equal(row.p25, null, `module row n=${row.n} leaked p25`);
        assert.equal(row.median, null, `module row n=${row.n} leaked median`);
        assert.equal(row.p75, null, `module row n=${row.n} leaked p75`);
      }
    }
    assert.ok(moduleLow > 0, "expected at least one suppressed module row to audit");

    const summary = readFileSync(
      "public/price-index/data/naples-home-price-index-v1-summary.csv",
      "utf8",
    );
    const [headerLine, ...lines] = summary.trim().split(/\r?\n/);
    assert.equal(headerLine.endsWith(",n,p25,median,p75"), true);

    let csvLow = 0;
    for (const line of lines) {
      if (!line.trim()) continue;
      const parts = line.split(",");
      const n = Number(parts.at(-4));
      const p25 = (parts.at(-3) ?? "").trim();
      const median = (parts.at(-2) ?? "").trim();
      const p75 = (parts.at(-1) ?? "").trim();
      if (!(n < PRICE_INDEX_MIN_CELL_N)) continue;
      csvLow += 1;
      assert.equal(p25, "", `CSV row with n=${n} published p25=${p25}`);
      assert.equal(median, "", `CSV row with n=${n} published median=${median}`);
      assert.equal(p75, "", `CSV row with n=${n} published p75=${p75}`);
    }
    assert.ok(csvLow > 0, "expected at least one suppressed CSV row to audit");
    assert.equal(csvLow, 20);
    assert.equal(moduleLow, 20);
  });

  it("ships Dataset JSON-LD with required fields", () => {
    const ld = priceIndexDatasetJsonLd();
    assert.equal(ld["@type"], "Dataset");
    assert.equal(ld.name, "Naples Home Price Index");
    assert.equal(ld.temporalCoverage, PRICE_INDEX_META.temporalCoverage);
    assert.equal(
      (ld.spatialCoverage as { name: string }).name,
      "Unincorporated Collier County, Florida",
    );
    assert.equal((ld.creator as { name: string }).name, "Naples List");
    assert.equal(ld.license, PRICE_INDEX_META.license);
    assert.equal(
      (ld.isBasedOn as { url: string }).url,
      PRICE_INDEX_META.sourcePage,
    );
    assert.ok(typeof ld.measurementTechnique === "string");
    assert.ok(Array.isArray(ld.distribution));
  });

  it("builds an SVG chart with credit for embeds", () => {
    const svg = buildPriceIndexChartSvg({
      job: "ac_replacement",
      credit: true,
    });
    assert.match(svg, /<svg /);
    assert.match(svg, /Naples Home Price Index/);
    assert.match(svg, /napleslist\.com\/price-index/);
    assert.equal(svg.includes("—"), false);
  });

  it("includes /price-index in the sitemap and inbound graph", () => {
    const urls = buildSitemapEntries(seedVendors).map((entry) => entry.url);
    assert.ok(urls.includes("https://napleslist.com/price-index"));
    assert.equal(
      urls.includes("https://napleslist.com/price-index/embed"),
      false,
    );
    const missing = sitemapPathsMissingInbound(seedVendors);
    assert.equal(
      missing.includes("/price-index"),
      false,
      "price-index must not be an orphan",
    );
  });

  it("lists the index in llms.txt and llms-full.txt", () => {
    const publicVendors = seedVendors.map(sanitizePublicVendor);
    const short = buildLlmsTxt(publicVendors);
    const full = buildLlmsFullTxt(publicVendors);
    for (const entry of LLMS_PRICE_INDEX_ENTRIES) {
      assert.match(short, new RegExp(entry.path.replace("/", "\\/")));
      assert.match(full, new RegExp(entry.path.replace("/", "\\/")));
    }
    assert.match(short, /Naples Home Price Index/);
    assert.match(full, /Trailing 12 months/);
    assert.match(full, /\$9,214/);
    assert.equal(short.includes("—"), false);
    assert.equal(full.includes("—"), false);
  });

  it("covers every display job in trailing data", () => {
    for (const job of PRICE_INDEX_DISPLAY_JOBS) {
      assert.ok(trailingRowForJob(job), `missing trailing row for ${job}`);
    }
  });
});

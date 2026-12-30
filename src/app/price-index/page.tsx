import type { Metadata } from "next";
import Link from "next/link";
import { PriceIndexChart } from "@/components/site/PriceIndexChart";
import { PriceIndexEmbedCopy } from "@/components/site/PriceIndexEmbedCopy";
import { PublicShell } from "@/components/site/PublicShell";
import { PRICE_INDEX_META } from "@/data/price-index-v1";
import {
  PRICE_INDEX_NOT_ENOUGH,
  PRICE_INDEX_RELATED_LINKS,
  areasForJob,
  displayJobRows,
  dwellingLabel,
  dwellingsForJob,
  formatCountCell,
  formatDeclaredDollars,
  formatIqrCell,
  formatMedianCell,
  formatPermitCount,
  incompleteQuarterNote,
  isIncompleteQuarter,
  priceIndexDatasetJsonLd,
  quartersForJob,
  shortJobLabel,
  suppressLowN,
  trailingRowForJob,
  zipsForJob,
} from "@/lib/price-index";
import { listPriceIndexAreaPages } from "@/lib/price-index-area-pages";
import { absoluteUrl, buildBreadcrumbJsonLd } from "@/lib/seo";

const TITLE = "Naples Home Price Index | Naples List";
const DESCRIPTION =
  "Median declared permit values for residential AC changeouts, roofs, water heaters, pools, windows, and shutters in unincorporated Collier County, compiled from county issued-permit records.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl("/price-index") },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: absoluteUrl("/price-index"),
    siteName: "Naples List",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
};

const HERO_JOBS = [
  "ac_replacement",
  "roof_replacement",
  "water_heater_replacement",
  "pool_new_construction",
  "windows_doors_only",
  "shutters_storm_protection",
] as const;

const AREA_NEIGHBORHOOD_LINKS = [
  { label: "North Naples", href: "/neighborhoods/north-naples" },
  { label: "East Naples", href: "/neighborhoods/east-naples" },
  { label: "Golden Gate Estates", href: "/neighborhoods/golden-gate-estates" },
] as const;

export default function PriceIndexPage() {
  const rows = displayJobRows();
  const datasetLd = priceIndexDatasetJsonLd();
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Naples Home Price Index", path: "/price-index" },
  ]);
  const defaultEmbedJob = "ac_replacement";

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="underline">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">Naples Home Price Index</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Unincorporated Collier County</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Naples Home Price Index
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            What permitted home projects are declared to cost in unincorporated Collier County,
            from Collier County Growth Management monthly permit reports.
          </p>
          <p className="mt-4 max-w-3xl text-sm text-[var(--muted)]">
            Coverage is unincorporated Collier County. The cities of Naples and Marco Island run
            their own permitting and are not represented in these files. Source:{" "}
            <a
              href={PRICE_INDEX_META.sourcePage}
              className="text-[var(--teal)] underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              Collier County monthly building permit reports
            </a>
            . Declared value is what the contractor states on the permit, not an invoice or a quote.
          </p>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Trailing 12 months at a glance</h2>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Window: {PRICE_INDEX_META.trailingWindowLabel}. Figures are median declared value with the
          middle half (25th to 75th percentile) and permit count.
        </p>
        <div className="mt-8 space-y-5">
          {HERO_JOBS.map((job) => {
            const row = trailingRowForJob(job);
            const cell = suppressLowN(row ?? undefined);
            if (!cell.ok || !row) {
              return (
                <p key={job} className="max-w-3xl text-[var(--muted)]">
                  {shortJobLabel(job)}: {PRICE_INDEX_NOT_ENOUGH}.
                </p>
              );
            }
            return (
              <p key={job} className="max-w-3xl text-[var(--ink)]">
                In the 12 months from {PRICE_INDEX_META.trailingWindowLabel}, the median declared
                value of a residential {shortJobLabel(job).toLowerCase()} permit in unincorporated
                Collier County was {formatDeclaredDollars(cell.stats.median)} (middle half{" "}
                {formatDeclaredDollars(cell.stats.p25)} to {formatDeclaredDollars(cell.stats.p75)},{" "}
                {formatPermitCount(cell.stats.n)} permits). Source: Collier County issued-permit
                records, compiled by Naples List.
              </p>
            );
          })}
        </div>
        <p className="mt-6 max-w-3xl text-sm text-[var(--muted)]">
          Painting, mold remediation, and water damage restoration are left out because the permit
          data does not cover them.
        </p>
      </section>

      <section className="border-y border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl">
          <h2 className="font-serif text-3xl">Job table</h2>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">
            Trailing 12 months ({PRICE_INDEX_META.trailingWindowLabel}), unincorporated Collier
            County. Year-over-year compares calendar 2025 to calendar 2026 (January through
            November). Cells with fewer than {PRICE_INDEX_META.minCellN} permits show &quot;
            {PRICE_INDEX_NOT_ENOUGH}&quot;.
          </p>
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-3 pr-4 font-medium">Job</th>
                  <th className="py-3 pr-4 font-medium">Median declared value</th>
                  <th className="py-3 pr-4 font-medium">Middle half</th>
                  <th className="py-3 pr-4 font-medium">Permits</th>
                  <th className="py-3 font-medium">Year-over-year</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.job} className="border-b border-[var(--border)]/70">
                    <td className="py-3 pr-4">
                      <a href={`#${row.anchor}`} className="text-[var(--teal)] underline">
                        {row.shortLabel}
                      </a>
                    </td>
                    <td className="py-3 pr-4">
                      {row.cell.ok
                        ? formatDeclaredDollars(row.cell.stats.median)
                        : PRICE_INDEX_NOT_ENOUGH}
                    </td>
                    <td className="py-3 pr-4">
                      {row.cell.ok
                        ? `${formatDeclaredDollars(row.cell.stats.p25)} to ${formatDeclaredDollars(row.cell.stats.p75)}`
                        : PRICE_INDEX_NOT_ENOUGH}
                    </td>
                    <td className="py-3 pr-4">
                      {row.cell.ok ? formatPermitCount(row.cell.stats.n) : PRICE_INDEX_NOT_ENOUGH}
                    </td>
                    <td className="py-3">{row.yoy.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Trend charts</h2>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Quarterly median declared value with the middle half as a shaded band. Incomplete quarters
          (2023 Q4, 2024 Q2) and the partial 2026 Q4 (October to November) are marked.
        </p>
        <div className="mt-8 space-y-12">
          {rows.map((row) => {
            const quarters = quartersForJob(row.job);
            return (
              <article key={row.job} id={row.anchor} className="scroll-mt-24">
                <h3 className="font-serif text-2xl">{row.shortLabel}</h3>
                <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">
                  {row.fullLabel}. Unincorporated Collier County. Source: Collier County issued
                  permits, compiled by Naples List.
                </p>
                <PriceIndexChart job={row.job} className="mt-4 max-w-3xl" />
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                        <th className="py-2 pr-4 font-medium">Quarter</th>
                        <th className="py-2 pr-4 font-medium">Median</th>
                        <th className="py-2 pr-4 font-medium">Middle half</th>
                        <th className="py-2 font-medium">Permits</th>
                      </tr>
                    </thead>
                    <tbody>
                      {quarters.map((q) => {
                        const cell = suppressLowN(q);
                        const note = incompleteQuarterNote(q.quarter);
                        return (
                          <tr key={q.quarter} className="border-b border-[var(--border)]/60">
                            <td className="py-2 pr-4">
                              {q.quarter}
                              {isIncompleteQuarter(q.quarter) ? " *" : ""}
                              {note ? (
                                <span className="block text-xs text-[var(--muted)]">{note}</span>
                              ) : null}
                            </td>
                            <td className="py-2 pr-4">
                              {cell.ok
                                ? formatDeclaredDollars(cell.stats.median)
                                : PRICE_INDEX_NOT_ENOUGH}
                            </td>
                            <td className="py-2 pr-4">
                              {cell.ok
                                ? `${formatDeclaredDollars(cell.stats.p25)} to ${formatDeclaredDollars(cell.stats.p75)}`
                                : PRICE_INDEX_NOT_ENOUGH}
                            </td>
                            <td className="py-2">
                              {cell.ok
                                ? formatPermitCount(cell.stats.n)
                                : PRICE_INDEX_NOT_ENOUGH}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3">
                  <a
                    href={`/price-index/chart.svg?job=${row.job}`}
                    className="text-[var(--teal)] underline"
                  >
                    Download SVG chart
                  </a>
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl">
          <h2 className="font-serif text-3xl">By area</h2>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">
            Trailing 12 months by area group and ZIP, unincorporated Collier County. Neighborhood
            hubs:{" "}
            {AREA_NEIGHBORHOOD_LINKS.map((link, index) => (
              <span key={link.href}>
                {index > 0 ? ", " : ""}
                <Link href={link.href} className="text-[var(--teal)] underline">
                  {link.label}
                </Link>
              </span>
            ))}
            .
          </p>
          <div className="mt-8 space-y-10">
            {rows.slice(0, 6).map((row) => {
              const areas = areasForJob(row.job);
              const zips = zipsForJob(row.job);
              return (
                <div key={`area-${row.job}`}>
                  <h3 className="font-serif text-2xl">{row.shortLabel}</h3>
                  <div className="mt-4 overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                          <th className="py-2 pr-4 font-medium">Area group</th>
                          <th className="py-2 pr-4 font-medium">Median declared value</th>
                          <th className="py-2 pr-4 font-medium">Middle half</th>
                          <th className="py-2 font-medium">Permits</th>
                        </tr>
                      </thead>
                      <tbody>
                        {areas.map((area) => (
                          <tr key={area.areaGroup} className="border-b border-[var(--border)]/60">
                            <td className="py-2 pr-4">{area.areaGroup}</td>
                            <td className="py-2 pr-4">{formatMedianCell(area)}</td>
                            <td className="py-2 pr-4">{formatIqrCell(area)}</td>
                            <td className="py-2">{formatCountCell(area)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {zips.length ? (
                    <div className="mt-4 overflow-x-auto">
                      <table className="min-w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                            <th className="py-2 pr-4 font-medium">ZIP</th>
                            <th className="py-2 pr-4 font-medium">Area</th>
                            <th className="py-2 pr-4 font-medium">Median declared value</th>
                            <th className="py-2 font-medium">Permits</th>
                          </tr>
                        </thead>
                        <tbody>
                          {zips.map((zip) => (
                            <tr key={zip.zip} className="border-b border-[var(--border)]/60">
                              <td className="py-2 pr-4">{zip.zip}</td>
                              <td className="py-2 pr-4">{zip.area}</td>
                              <td className="py-2 pr-4">{formatMedianCell(zip)}</td>
                              <td className="py-2">{formatCountCell(zip)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Single-family vs condo</h2>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Full sample window ({PRICE_INDEX_META.windowLabel}), by dwelling type coded from the
          permit record.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                <th className="py-2 pr-4 font-medium">Job</th>
                <th className="py-2 pr-4 font-medium">Dwelling</th>
                <th className="py-2 pr-4 font-medium">Median declared value</th>
                <th className="py-2 pr-4 font-medium">Middle half</th>
                <th className="py-2 font-medium">Permits</th>
              </tr>
            </thead>
            <tbody>
              {rows.flatMap((row) =>
                dwellingsForJob(row.job).map((dwelling) => (
                  <tr
                    key={`${row.job}-${dwelling.dwelling}`}
                    className="border-b border-[var(--border)]/60"
                  >
                    <td className="py-2 pr-4">{row.shortLabel}</td>
                    <td className="py-2 pr-4">{dwellingLabel(dwelling.dwelling)}</td>
                    <td className="py-2 pr-4">{formatMedianCell(dwelling)}</td>
                    <td className="py-2 pr-4">{formatIqrCell(dwelling)}</td>
                    <td className="py-2">{formatCountCell(dwelling)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section id="methodology" className="scroll-mt-24 border-y border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl max-w-3xl">
          <h2 className="font-serif text-3xl">Methodology</h2>
          <ul className="mt-6 list-disc space-y-3 pl-5 text-[var(--muted)]">
            <li>
              <strong className="text-[var(--ink)]">Source.</strong> Collier County Growth
              Management monthly Issued Building Permits files from the{" "}
              <a
                href={PRICE_INDEX_META.sourcePage}
                className="text-[var(--teal)] underline"
                rel="noopener noreferrer"
                target="_blank"
              >
                county reports page
              </a>
              . Compiled by Naples List.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Measure.</strong> Declared Value on each permit.
              County bulletin A-100 defines it as the applicant&apos;s claimed valuation, subject to
              review by the building official, excluding land. It is not a verified invoice or a
              quote, and it may differ from the final price paid.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Job classification.</strong> Jobs are mapped from
              permit-number prefix and permit type (PRAR Mechanical = AC changeout; PRRF Roof/Reroof
              = roof replacement; PRWH = water heater; PRSPL Pool split by construction type; PRSD
              split into windows/doors, shutters/storm protection, and garage doors; PRAS aluminum
              structures; PRSO solar).
            </li>
            <li>
              <strong className="text-[var(--ink)]">Outlier exclusion.</strong> Residential permits
              only. Revisions, cancelled, denied, or rejected permits, duplicates, and declared
              values at or below $100 or above $1,000,000 are removed.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Medians and IQR.</strong> Each published cell
              shows the median and the interquartile range (25th to 75th percentile) with the permit
              count. Cells with fewer than {PRICE_INDEX_META.minCellN} permits are suppressed as
              &quot;{PRICE_INDEX_NOT_ENOUGH}&quot;.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Date range.</strong>{" "}
              {PRICE_INDEX_META.windowLabel} ({formatPermitCount(PRICE_INDEX_META.permitCount)}{" "}
              residential permits kept). Known gaps: December 2023 and April 2024 issued files are
              unavailable or mislabeled.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Coverage.</strong> Unincorporated Collier County.
              The City of Naples and the City of Marco Island issue their own permits and are not in
              these county files.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Not covered.</strong> Painting, mold remediation,
              and water damage restoration are excluded because the permit data does not cover them.
            </li>
            <li>
              <strong className="text-[var(--ink)]">Refresh cadence.</strong> The county posts the
              prior month&apos;s issued file early the next month. Naples List aims to refresh the
              index about two weeks after each quarter closes: mid-January (Q4), mid-April (Q1),
              mid-July (Q2), and mid-October (Q3).
            </li>
            <li>
              <strong className="text-[var(--ink)]">License.</strong> Compiled tables are offered
              under{" "}
              <a
                href={PRICE_INDEX_META.license}
                className="text-[var(--teal)] underline"
                rel="noopener noreferrer"
                target="_blank"
              >
                CC BY 4.0
              </a>
              , with attribution &quot;{PRICE_INDEX_META.attribution}&quot;.
            </li>
          </ul>
          <p className="mt-6">
            <a
              href="/price-index/data/naples-home-price-index-v1-summary.csv"
              className="text-[var(--teal)] underline"
            >
              Download summary CSV
            </a>{" "}
            (aggregated counts and percentiles only; no permit numbers, addresses, or names).
          </p>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Embed this chart</h2>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Lightweight iframe with a static SVG chart. No tracking script required. Credit link must
          stay visible.
        </p>
        <PriceIndexChart job={defaultEmbedJob} credit className="mt-6 max-w-3xl" />
        <PriceIndexEmbedCopy job={defaultEmbedJob} />
        <p className="mt-4 text-sm text-[var(--muted)]">
          Preview:{" "}
          <Link
            href={`/price-index/embed?job=${defaultEmbedJob}`}
            className="text-[var(--teal)] underline"
          >
            /price-index/embed?job={defaultEmbedJob}
          </Link>
          . SVG download (for reporters who cannot embed):{" "}
          <a
            href={`/price-index/chart.svg?job=${defaultEmbedJob}`}
            className="text-[var(--teal)] underline"
          >
            chart.svg
          </a>
          .
        </p>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">By neighborhood</h2>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Area pages with at least 30 permits in the trailing 12 months, for jobs that map to a Naples List trade hub. Figures are median declared values in unincorporated Collier County.
        </p>
        <ul className="mt-6 columns-1 gap-x-10 space-y-2 md:columns-2">
          {listPriceIndexAreaPages().map((page) => (
            <li key={page.path} className="break-inside-avoid">
              <Link href={page.path} className="text-[var(--teal)] underline">
                {page.jobLabel} in {page.areaLabel}
              </Link>
              <span className="text-sm text-[var(--muted)]">
                {" "}
                ({formatDeclaredDollars(page.median)}, n {formatPermitCount(page.n)})
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl">
          <h2 className="font-serif text-3xl">Related pages</h2>
          <ul className="mt-6 space-y-3">
            {PRICE_INDEX_RELATED_LINKS.map((group) => (
              <li key={group.job}>
                <span className="text-[var(--ink)]">{shortJobLabel(group.job)}: </span>
                {group.categoryHref ? (
                  <>
                    <Link href={group.categoryHref} className="text-[var(--teal)] underline">
                      {group.categoryLabel}
                    </Link>
                    {"; "}
                  </>
                ) : null}
                {group.guides.map((guide, index) => (
                  <span key={guide.href}>
                    {index > 0 ? "; " : ""}
                    <Link href={guide.href} className="text-[var(--teal)] underline">
                      {guide.label}
                    </Link>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Update log</h2>
        <ul className="mt-4 space-y-2 text-[var(--muted)]">
          <li>
            <strong className="text-[var(--ink)]">2026-12-30 (v1).</strong> First public release.
            Window {PRICE_INDEX_META.windowLabel}. Trailing 12 months{" "}
            {PRICE_INDEX_META.trailingWindowLabel}. {formatPermitCount(PRICE_INDEX_META.permitCount)}{" "}
            residential permits.
          </li>
        </ul>
      </section>
    </PublicShell>
  );
}

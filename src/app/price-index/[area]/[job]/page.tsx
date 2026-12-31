import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/site/PublicShell";
import { PRICE_INDEX_META } from "@/data/price-index-v1";
import { listingHref, listingLinkLabel } from "@/lib/internal-linking";
import {
  areaPageDatasetJsonLd,
  areaVsCounty,
  buildAreaPageFaqs,
  buildAreaPageIntro,
  getPriceIndexAreaPage,
  priceIndexAreaPageParams,
  selectAreaPageVendors,
  yoyDirection,
  yoyPct,
} from "@/lib/price-index-area-pages";
import {
  formatDeclaredDollars,
  formatPermitCount,
} from "@/lib/price-index";
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  categoryFaqJsonLd,
} from "@/lib/seo";
import { publishedSeedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

type RouteParams = Promise<{ area: string; job: string }>;

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return priceIndexAreaPageParams();
}

export async function generateMetadata({
  params,
}: {
  params: RouteParams;
}): Promise<Metadata> {
  const { area, job } = await params;
  const page = getPriceIndexAreaPage(area, job);
  if (!page) return {};
  const title = `${page.jobLabel} in ${page.areaLabel} | Naples Home Price Index`;
  const description = `Median declared value for residential ${page.jobLabel.toLowerCase()} permits in ${page.areaLabel}, unincorporated Collier County, from county issued-permit records.`;
  return {
    title: { absolute: `${title} | Naples List` },
    description,
    alternates: { canonical: absoluteUrl(page.path) },
    openGraph: {
      title,
      description,
      url: absoluteUrl(page.path),
      siteName: "Naples List",
      locale: "en_US",
      type: "website",
    },
  };
}

export default async function PriceIndexAreaJobPage({
  params,
}: {
  params: RouteParams;
}) {
  const { area, job } = await params;
  const page = getPriceIndexAreaPage(area, job);
  if (!page) notFound();

  const intro = buildAreaPageIntro(page);
  const faqs = buildAreaPageFaqs(page);
  const datasetLd = areaPageDatasetJsonLd(page);
  const faqLd = categoryFaqJsonLd(faqs);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Naples Home Price Index", path: "/price-index" },
    { name: `${page.jobLabel} in ${page.areaLabel}`, path: page.path },
  ]);

  const vendors = selectAreaPageVendors(
    page,
    publishedSeedPublicVendors() as Vendor[],
    6,
  );
  const vs = areaVsCounty(page);
  const yoy = yoyDirection(page);
  const pct = yoyPct(page);
  const countyDelta =
    page.countyMedian > 0
      ? ((page.median - page.countyMedian) / page.countyMedian) * 100
      : null;

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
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
              <li>
                <Link href="/price-index" className="underline">
                  Naples Home Price Index
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">
                {page.jobLabel} in {page.areaLabel}
              </li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Unincorporated Collier County</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            {page.jobLabel} in {page.areaLabel}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{intro}</p>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Median declared value</h2>
        <dl className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <dt className="text-sm text-[var(--muted)]">Median declared value</dt>
            <dd className="mt-1 font-serif text-4xl">
              {formatDeclaredDollars(page.median)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--muted)]">Middle half (p25 to p75)</dt>
            <dd className="mt-1 text-2xl">
              {formatDeclaredDollars(page.p25)} to {formatDeclaredDollars(page.p75)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--muted)]">Permits</dt>
            <dd className="mt-1 text-2xl">{formatPermitCount(page.n)}</dd>
          </div>
          <div>
            <dt className="text-sm text-[var(--muted)]">Window</dt>
            <dd className="mt-1 text-2xl">{page.windowLabel}</dd>
          </div>
        </dl>

        <div className="mt-10 space-y-4 max-w-3xl text-[var(--muted)]">
          <p>
            Countywide median declared value for the same job and window:{" "}
            <strong className="text-[var(--ink)]">
              {formatDeclaredDollars(page.countyMedian)}
            </strong>
            {countyDelta != null ? (
              <>
                {" "}
                (
                {vs === "near"
                  ? `${page.areaLabel} is within ${Math.abs(countyDelta).toFixed(1)}% of the county figure`
                  : `${page.areaLabel} is ${Math.abs(countyDelta).toFixed(1)}% ${vs} the county figure`}
                ).
              </>
            ) : null}
          </p>
          {yoy !== "missing" && pct != null && page.priorMedian != null ? (
            <p>
              Year over year versus {page.priorWindowLabel}: the local median declared value
              moved {pct > 0 ? "+" : ""}
              {pct.toFixed(1)}% from {formatDeclaredDollars(page.priorMedian)}
              {yoy === "flat" ? ", essentially flat." : "."}
            </p>
          ) : (
            <p>
              Year-over-year change is not published here because the prior window did not meet
              the minimum permit count.
            </p>
          )}
          <p>
            Declared value is what the contractor states on the permit, not an invoice or a quote.
            Coverage is unincorporated Collier County. Methodology:{" "}
            <Link href="/price-index#methodology" className="text-[var(--teal)] underline">
              Naples Home Price Index methodology
            </Link>
            . Source:{" "}
            <a
              href={PRICE_INDEX_META.sourcePage}
              className="text-[var(--teal)] underline"
              rel="noopener noreferrer"
              target="_blank"
            >
              Collier County monthly building permit reports
            </a>
            .
          </p>
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-[#f3ede2] py-12">
        <div className="container-nl max-w-3xl">
          <h2 className="font-serif text-3xl">FAQ</h2>
          <div className="mt-6 space-y-6">
            {faqs.map((faq) => (
              <div key={faq.question}>
                <h3 className="font-serif text-2xl">{faq.question}</h3>
                <p className="mt-2 text-[var(--muted)]">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-nl py-12">
        <h2 className="font-serif text-3xl">Related pages</h2>
        <ul className="mt-4 space-y-2">
          <li>
            <Link href="/price-index" className="text-[var(--teal)] underline">
              Naples Home Price Index
            </Link>
          </li>
          {page.categoryHref ? (
            <li>
              <Link href={page.categoryHref} className="text-[var(--teal)] underline">
                {page.categoryName} category
              </Link>
            </li>
          ) : null}
          <li>
            <Link href={page.guideHref} className="text-[var(--teal)] underline">
              {page.guideLabel}
            </Link>
          </li>
          {page.neighborhoodSlug ? (
            <li>
              <Link
                href={`/neighborhoods/${page.neighborhoodSlug}`}
                className="text-[var(--teal)] underline"
              >
                {page.areaLabel} neighborhood hub
              </Link>
            </li>
          ) : null}
        </ul>

        {vendors.length ? (
          <div className="mt-10">
            <h3 className="font-serif text-2xl">Local listings in this trade</h3>
            <ul className="mt-4 space-y-2">
              {vendors.map((vendor) => (
                <li key={vendor.slug}>
                  <Link href={listingHref(vendor)} className="text-[var(--teal)] underline">
                    {listingLinkLabel(vendor)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>
    </PublicShell>
  );
}

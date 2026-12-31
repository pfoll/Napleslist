import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import {
  getNeighborhood,
  listNeighborhoods,
  neighborhoodPageHeadline,
  otherNeighborhoods,
} from "@/data/neighborhoods";
import { getHomeownerGuide } from "@/lib/guides";
import {
  activeServiceCategories,
  categoryToSlug,
  vendorsInCategory,
} from "@/lib/category-slug";
import { indexableTradeLinksForNeighborhood } from "@/lib/internal-linking";
import {
  neighborhoodCategoryFallback,
  selectNeighborhoodVendors,
} from "@/lib/neighborhood-match";
import {
  buildBreadcrumbJsonLd,
  neighborhoodCollectionJsonLd,
  neighborhoodFaqJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { publishedSeedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return listNeighborhoods().map((neighborhood) => ({ slug: neighborhood.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const neighborhood = getNeighborhood(slug);
  if (!neighborhood) {
    return { title: { absolute: "Naples neighborhood home services | Naples List" } };
  }
  return pageSocialMetadata({
    title: neighborhood.title,
    description: neighborhood.description,
    path: `/neighborhoods/${neighborhood.slug}`,
  });
}

export default async function NeighborhoodPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const neighborhood = getNeighborhood(slug);
  if (!neighborhood) notFound();

  const publicVendors = publishedSeedPublicVendors() as Vendor[];
  const vendors = selectNeighborhoodVendors(publicVendors, neighborhood, 10);
  const categoryFallback = neighborhoodCategoryFallback(publicVendors, neighborhood, vendors);
  const relatedGuides = neighborhood.relatedGuideSlugs
    .map((guideSlug) => getHomeownerGuide(guideSlug))
    .filter((guide): guide is NonNullable<typeof guide> => Boolean(guide));
  const jsonLd = neighborhoodCollectionJsonLd(neighborhood, vendors);
  const faqJsonLd = neighborhoodFaqJsonLd(neighborhood.faqs);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Neighborhoods", path: "/neighborhoods" },
    { name: neighborhood.name, path: `/neighborhoods/${neighborhood.slug}` },
  ]);
  const nearby = otherNeighborhoods(neighborhood.slug);
  const headline = neighborhoodPageHeadline(neighborhood);
  const categoryCounts = new Map<string, number>();
  for (const category of activeServiceCategories(publicVendors)) {
    categoryCounts.set(
      categoryToSlug(category),
      vendorsInCategory(publicVendors, category).length,
    );
  }
  const tradeLinks = indexableTradeLinksForNeighborhood(
    neighborhood,
    categoryCounts,
  );

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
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
                <Link href="/neighborhoods" className="underline">
                  Neighborhoods
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{neighborhood.name}</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Naples neighborhood</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            {headline}
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{neighborhood.intro}</p>
        </div>
      </section>

      <section className="container-nl space-y-10 py-12">
        <article className="card p-7 md:p-8">
          <p className="eyebrow">Homeowner context</p>
          <h2 className="mt-2 font-serif text-3xl">
            What {neighborhood.name} houses usually need
          </h2>
          <div className="mt-4 space-y-4 text-[var(--muted)]">
            {neighborhood.context.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <ul className="mt-6 space-y-3">
            {neighborhood.maintenanceNotes.map((note) => (
              <li key={note} className="rounded-2xl border border-[var(--border)] bg-[#f3ede2] px-4 py-3">
                {note}
              </li>
            ))}
          </ul>
        </article>

        <section>
          <p className="eyebrow">Top trades</p>
          <h2 className="mt-2 font-serif text-3xl">Browse by home service</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {tradeLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>

        {vendors.length ? (
          <section>
            <p className="eyebrow">Curated local slice</p>
            <h2 className="mt-2 font-serif text-3xl">
              {categoryFallback
                ? "Naples area pros in these trades"
                : `${neighborhood.name} home-service pros`}
            </h2>
            <p className="mt-3 max-w-3xl text-[var(--muted)]">
              {categoryFallback
                ? `No public listings currently name ${neighborhood.name} in their service area. These Naples List pros cover the trades homeowners call most here.`
                : `A short list for this neighborhood: claimed featured memberships first when a seat is filled, then public listings in the trades ${neighborhood.name} houses actually call.`}
            </p>
            <div className="mt-4 grid gap-5">
              {vendors.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
            <div className="mt-8">
              <Link href="/services" className="btn btn-teal">
                View all {publicVendors.length} Naples home-service pros
              </Link>
            </div>
          </section>
        ) : (
          <p className="text-[var(--muted)]">
            No public listings currently match {neighborhood.name}. Check the full services directory.
          </p>
        )}

        {relatedGuides.length ? (
          <section>
            <p className="eyebrow">Cost guides</p>
            <h2 className="mt-2 font-serif text-3xl">Related guides</h2>
            <ul className="mt-4 space-y-2">
              {relatedGuides.map((guide) => (
                <li key={guide.slug}>
                  <Link href={`/guides/${guide.slug}`} className="text-[var(--teal)] underline">
                    {guide.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section>
          <p className="eyebrow">Neighborhood FAQ</p>
          <h2 className="mt-2 font-serif text-3xl">
            {neighborhood.name} homeowner questions
          </h2>
          <div className="mt-4 space-y-4">
            {neighborhood.faqs.map((faq) => (
              <article key={faq.question} className="card p-6">
                <h3 className="font-serif text-2xl">{faq.question}</h3>
                <p className="mt-3 text-[var(--muted)]">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <p className="eyebrow">More Naples neighborhoods</p>
          <h2 className="mt-2 font-serif text-3xl">Other neighborhood hubs</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {nearby.map((item) => (
              <Link
                key={item.slug}
                href={`/neighborhoods/${item.slug}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {item.name}
              </Link>
            ))}
          </div>
          <p className="mt-6">
            <Link href="/neighborhoods" className="text-[var(--teal)] underline">
              Browse all Naples area neighborhoods
            </Link>
          </p>
        </section>
      </section>
    </PublicShell>
  );
}
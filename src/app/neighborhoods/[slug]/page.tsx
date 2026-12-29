import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import { CATEGORY_GUIDES, TOP_CATEGORY_GUIDE_SLUGS } from "@/data/category-guides";
import {
  getNeighborhood,
  listNeighborhoods,
  otherNeighborhoods,
} from "@/data/neighborhoods";
import { selectNeighborhoodVendors } from "@/lib/neighborhood-match";
import {
  buildBreadcrumbJsonLd,
  neighborhoodCollectionJsonLd,
  neighborhoodFaqJsonLd,
  neighborhoodPageDescription,
  neighborhoodPageTitle,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

export const dynamic = "force-dynamic";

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
    title: neighborhoodPageTitle(neighborhood.name),
    description: neighborhoodPageDescription(neighborhood.name, neighborhood.description),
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

  const publicVendors = (await getCachedPublicVendors()) as Vendor[];
  const vendors = selectNeighborhoodVendors(publicVendors, neighborhood, 10);
  const jsonLd = neighborhoodCollectionJsonLd(neighborhood, vendors);
  const faqJsonLd = neighborhoodFaqJsonLd(neighborhood.faqs);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
    { name: neighborhood.name, path: `/neighborhoods/${neighborhood.slug}` },
  ]);
  const nearby = otherNeighborhoods(neighborhood.slug);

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
                <Link href="/services" className="underline">
                  Services
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{neighborhood.name}</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Naples neighborhood</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Trusted Home Services in {neighborhood.name}, Naples FL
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
            {TOP_CATEGORY_GUIDE_SLUGS.map((categorySlug) => (
              <Link
                key={categorySlug}
                href={`/services/category/${categorySlug}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {CATEGORY_GUIDES[categorySlug].category}
              </Link>
            ))}
          </div>
        </section>

        {vendors.length ? (
          <section>
            <p className="eyebrow">Curated local slice</p>
            <h2 className="mt-2 font-serif text-3xl">
              {neighborhood.name} home-service pros
            </h2>
            <p className="mt-3 max-w-3xl text-[var(--muted)]">
              A short list for this neighborhood: claimed featured memberships first when a seat is filled, then vetted public listings in the trades {neighborhood.name} houses actually call.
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
        </section>

        <p>
          <Link href="/services" className="text-[var(--teal)] underline">
            Back to the full services directory
          </Link>
        </p>
      </section>
    </PublicShell>
  );
}

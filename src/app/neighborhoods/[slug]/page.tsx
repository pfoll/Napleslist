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
import { vendorsServingNeighborhood } from "@/lib/neighborhood-match";
import {
  neighborhoodCollectionJsonLd,
  neighborhoodPageDescription,
  neighborhoodPageTitle,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { listPublicVendors } from "@/lib/store";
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

  const vendors = vendorsServingNeighborhood(
    (await listPublicVendors()) as Vendor[],
    neighborhood.name,
  );
  const anchors = vendors.filter((vendor) => vendor.listingTier === "anchor");
  const preferred = vendors.filter((vendor) => vendor.listingTier === "preferred");
  const basic = vendors.filter((vendor) => vendor.listingTier === "basic");
  const jsonLd = neighborhoodCollectionJsonLd(neighborhood, vendors);
  const nearby = otherNeighborhoods(neighborhood.slug);

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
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

        {anchors.length ? (
          <section>
            <p className="eyebrow">Pinned first</p>
            <h2 className="mt-2 font-serif text-3xl">Category Anchor</h2>
            <div className="mt-4 grid gap-5">
              {anchors.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {preferred.length ? (
          <section>
            <p className="eyebrow">Capped at three per trade</p>
            <h2 className="mt-2 font-serif text-3xl">Preferred Vendors</h2>
            <div className="mt-4 grid gap-5">
              {preferred.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {basic.length ? (
          <section>
            <p className="eyebrow">Public listings</p>
            <h2 className="mt-2 font-serif text-3xl">Listed Vendors</h2>
            <div className="mt-4 grid gap-5">
              {basic.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}
        {!vendors.length ? (
          <p className="text-[var(--muted)]">
            No public listings currently match {neighborhood.name}. Check the full services directory.
          </p>
        ) : null}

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

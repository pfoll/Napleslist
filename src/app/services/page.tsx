import type { Metadata } from "next";
import Link from "next/link";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import { ServicesDirectory } from "@/components/site/ServicesDirectory";
import { listCrossLinkNeighborhoods } from "@/data/neighborhoods";
import { activeServiceCategories, categoryToSlug } from "@/lib/category-slug";
import {
  buildBreadcrumbJsonLd,
  servicesCollectionJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

export const revalidate = 60;

export const metadata: Metadata = pageSocialMetadata({
  title: "Home Services in Naples, FL | Naples List",
  description:
    "Browse vetted Naples home services by trade and neighborhood. Claimed featured memberships sit first when a seat is filled, then public listings.",
  path: "/services",
});

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const vendors = await getCachedPublicVendors();
  const categories = activeServiceCategories(vendors);
  const neighborhoods = listCrossLinkNeighborhoods();
  const collectionLd = servicesCollectionJsonLd(categories, vendors as Vendor[]);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Services", path: "/services" },
  ]);

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <section className="band-linen border-b border-[var(--border)] py-16">
        <div className="container-nl">
          <p className="eyebrow">Flagship directory</p>
          <h1 className="mt-3 max-w-3xl font-serif text-5xl md:text-6xl">Home services, kept short on purpose.</h1>
          <p className="mt-4 max-w-2xl text-lg text-[var(--muted)]">
            Vetted public listings stay free to browse, with a quiet claim link. Paid Founding Preferred and Exclusive Category Anchor memberships appear only after a business claims and enrolls. No lead auctions.
          </p>
        </div>
      </section>
      <section className="container-nl py-12">
        <div className="mb-8">
          <p className="eyebrow">Browse by trade</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) => (
              <Link
                key={category}
                href={`/services/category/${categoryToSlug(category)}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {category}
              </Link>
            ))}
          </div>
        </div>
        <div className="mb-8">
          <p className="eyebrow">Browse by Naples Neighborhood</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {neighborhoods.map((neighborhood) => (
              <Link
                key={neighborhood.slug}
                href={`/neighborhoods/${neighborhood.slug}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {neighborhood.name}
              </Link>
            ))}
          </div>
        </div>
        <ServicesDirectory vendors={vendors} initialQuery={q ?? ""} />
        <div className="mt-14">
          <PresentingSponsorCard
            kicker="Featured Local Partner"
            title="Need a household name beside this list?"
            body="Category partners appear as an editorial card for a luxury realtor, wealth advisor, medspa, or private club."
          />
        </div>
      </section>
    </PublicShell>
  );
}

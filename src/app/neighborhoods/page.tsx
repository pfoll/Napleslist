import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/site/PublicShell";
import { listNeighborhoods } from "@/data/neighborhoods";
import {
  buildBreadcrumbJsonLd,
  neighborhoodsIndexJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

const INDEX_TITLE = "Naples Neighborhood Home Services | Naples List";
const INDEX_DESCRIPTION =
  "Home services by Naples area neighborhood: local housing, salt air, flood zone, HOA, and permit notes, plus vetted pros and homeowner cost guides.";

export const metadata: Metadata = pageSocialMetadata({
  title: INDEX_TITLE,
  description: INDEX_DESCRIPTION,
  path: "/neighborhoods",
});

export default function NeighborhoodsIndexPage() {
  const neighborhoods = listNeighborhoods();
  const collectionLd = neighborhoodsIndexJsonLd(neighborhoods);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Neighborhoods", path: "/neighborhoods" },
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
          <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
            <ol className="flex flex-wrap items-center gap-2">
              <li>
                <Link href="/" className="underline">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">Neighborhoods</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Naples area neighborhoods</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Naples Area Neighborhoods
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            Pick a neighborhood to see the home-service issues that come up there, the trades
            homeowners call most, related cost guides, and vetted Naples List pros.
          </p>
        </div>
      </section>

      <section className="container-nl py-12">
        <div className="grid gap-5 md:grid-cols-2">
          {neighborhoods.map((neighborhood) => (
            <article key={neighborhood.slug} className="card p-7">
              <h2 className="font-serif text-3xl">
                <Link
                  href={`/neighborhoods/${neighborhood.slug}`}
                  className="text-[var(--ink)] no-underline hover:underline"
                >
                  {neighborhood.name}
                </Link>
              </h2>
              <p className="mt-3 text-[var(--muted)]">{neighborhood.intro}</p>
              <p className="mt-4">
                <Link
                  href={`/neighborhoods/${neighborhood.slug}`}
                  className="text-[var(--teal)] underline"
                >
                  Home services in {neighborhood.name}
                </Link>
              </p>
            </article>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
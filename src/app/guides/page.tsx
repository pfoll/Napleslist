import type { Metadata } from "next";
import Link from "next/link";
import { CheatSheetDownload } from "@/components/site/CheatSheetDownload";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { PublicShell } from "@/components/site/PublicShell";
import { listHomeownerGuides } from "@/lib/guides";
import {
  buildBreadcrumbJsonLd,
  guidesHubJsonLd,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

export const metadata: Metadata = pageSocialMetadata({
  title: "Naples Homeowner Guides | Naples List",
  description:
    "Local Naples and Collier County homeowner guides: cost ranges, hurricane-season prep, snowbird house closing, and hiring checks.",
  path: "/guides",
});

export default function GuidesHubPage() {
  const guides = listHomeownerGuides();
  const collectionLd = guidesHubJsonLd(guides);
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Guides", path: "/guides" },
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
              <li aria-current="page">Guides</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">Naples homeowner guides</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">
            Practical notes for the people who keep a house here.
          </h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            Cost ranges, hurricane prep, and snowbird closing lists written for Naples and Collier County homes. Start with a guide, then browse the matching local trade.
          </p>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            A correction or a local detail we missed? Email{" "}
            <PublicEmailLink className="text-[var(--teal)] underline" />.
          </p>
          <p className="mt-6 flex flex-wrap gap-3">
            <Link href="/services" className="btn btn-teal">
              Browse home services
            </Link>
            <Link href="/cheat-sheet" className="btn btn-ghost">
              Naples Homeowner Cheat Sheet
            </Link>
            <Link href="/price-index" className="btn btn-ghost">
              Naples Home Price Index
            </Link>
            <CheatSheetDownload source="guides" label="Download the cheat sheet" />
          </p>
        </div>
      </section>
      <section className="container-nl grid gap-5 py-12 md:grid-cols-2">
        {guides.map((guide) => (
          <article key={guide.slug} className="card p-7">
            <p className="eyebrow">{guide.tags.join(" · ")}</p>
            <h2 className="mt-3 font-serif text-3xl">
              <Link href={`/guides/${guide.slug}`} className="no-underline">
                {guide.title}
              </Link>
            </h2>
            <p className="mt-3 text-[var(--muted)]">{guide.summary}</p>
            <p className="mt-4 text-sm text-[var(--muted)]">{guide.readMinutes} min read</p>
            <p className="mt-5">
              <Link href={`/guides/${guide.slug}`} className="text-[var(--teal)] underline">
                Read the guide
              </Link>
            </p>
          </article>
        ))}
      </section>
    </PublicShell>
  );
}

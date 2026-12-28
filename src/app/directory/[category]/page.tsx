import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import {
  DIRECTORY_CATEGORIES,
  directoryMeta,
  directoryPicks,
} from "@/data/directory";
import { isDiningDirectorySlug } from "@/lib/dining-redirects";
import { pageSocialMetadata } from "@/lib/social-metadata";
import type { DirectoryCategory } from "@/lib/types";

const DIRECTORY_SEO: Record<
  DirectoryCategory,
  { title: string; description: string }
> = {
  events: {
    title: "Naples Events | Naples List",
    description:
      "Naples arts and community events, with standing cultural institutions and sourced weekly notes. Naples List does not invent event dates.",
  },
  live: {
    title: "Naples Home Watch & Household Services | Naples List",
    description:
      "Home watch, design, and household services seasonal Naples homeowners use when the house sits empty for the summer.",
  },
  play: {
    title: "Things to Do in Naples, FL | Naples List",
    description:
      "Beaches, gardens, and outdoor institutions for an unhurried Naples week, from Naples Pier to Naples Botanical Garden.",
  },
  shop: {
    title: "Naples Shopping Districts | Naples List",
    description:
      "Naples shopping districts worth an afternoon, including Fifth Avenue South and Third Street South.",
  },
  stay: {
    title: "Where to Stay in Naples, FL | Naples List",
    description:
      "Beach resorts and in-town inns for visiting family in Naples, FL. Established properties, not a booking engine.",
  },
};

export function generateStaticParams() {
  return DIRECTORY_CATEGORIES.map((category) => ({ category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  if (isDiningDirectorySlug(category)) {
    return { title: { absolute: "Home Services in Naples, FL | Naples List" } };
  }
  if (!DIRECTORY_CATEGORIES.includes(category as DirectoryCategory)) {
    return { title: { absolute: "Naples List" } };
  }
  const key = category as DirectoryCategory;
  const seo = DIRECTORY_SEO[key];
  return {
    ...pageSocialMetadata({
      title: seo.title,
      description: seo.description,
      path: `/directory/${key}`,
    }),
    robots: { index: false, follow: true },
  };
}

export default async function DirectoryCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  if (isDiningDirectorySlug(category)) permanentRedirect("/services");
  if (!DIRECTORY_CATEGORIES.includes(category as DirectoryCategory)) notFound();
  const key = category as DirectoryCategory;
  const meta = directoryMeta[key];
  const picks = directoryPicks[key];

  return (
    <PublicShell>
      <section className="container-nl py-12">
        <p className="eyebrow">{meta.eyebrow}</p>
        <h1 className="mt-3 font-serif text-5xl">{meta.title}</h1>
        <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{meta.intro}</p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {picks.map((pick) => (
            <article key={pick.name} className="card p-6">
              <p className="eyebrow">{pick.neighborhood}</p>
              <h2 className="mt-2 font-serif text-3xl">{pick.name}</h2>
              <p className="mt-3 text-[var(--muted)]">{pick.blurb}</p>
              <p className="mt-3 text-sm">{pick.meta}</p>
              {pick.website ? (
                <a className="mt-4 inline-block text-[var(--teal)] underline" href={pick.website} target="_blank" rel="noopener noreferrer">
                  Visit site
                </a>
              ) : null}
            </article>
          ))}
        </div>
        <div className="mt-12">
          <PresentingSponsorCard
            title="Category presenting partner"
            body={`A single editorial placement for ${meta.sponsorHint} No banner inventory.`}
          />
        </div>
      </section>
    </PublicShell>
  );
}

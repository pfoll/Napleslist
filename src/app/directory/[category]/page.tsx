import { notFound, permanentRedirect } from "next/navigation";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import {
  DIRECTORY_CATEGORIES,
  directoryMeta,
  directoryPicks,
} from "@/data/directory";
import { isDiningDirectorySlug } from "@/lib/dining-redirects";
import type { DirectoryCategory } from "@/lib/types";

export function generateStaticParams() {
  return DIRECTORY_CATEGORIES.map((category) => ({ category }));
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

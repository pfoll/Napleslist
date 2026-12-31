import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GuideRichText } from "@/components/site/GuideRichText";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { PublicShell } from "@/components/site/PublicShell";
import { VendorCard } from "@/components/site/VendorCard";
import {
  CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG,
  getNeighborhood,
} from "@/data/neighborhoods";
import {
  seedServiceCategories,
  slugToCategory,
  vendorsInCategory,
} from "@/lib/category-slug";
import {
  getHomeownerGuide,
  homeownerGuideSlugs,
  listHomeownerGuides,
  type GuideSection,
} from "@/lib/guides";
import { publishedSeedPublicVendors } from "@/lib/public-vendors";
import {
  buildBreadcrumbJsonLd,
  categoryFaqJsonLd,
  guideArticleJsonLd,
  guideHowToJsonLd,
  guidePageTitle,
} from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

export const revalidate = 86400;
export const dynamicParams = false;

function GuideSectionBody({ section }: { section: GuideSection }) {
  if (section.blocks?.length) {
    return (
      <div className="mt-4 space-y-4 text-[var(--muted)]">
        {section.blocks.map((block, index) => {
          if (block.type === "p") {
            return (
              <p key={`${section.heading}-p-${index}`}>
                <GuideRichText text={block.text} />
              </p>
            );
          }
          const List = block.type === "ol" ? "ol" : "ul";
          return (
            <List
              key={`${section.heading}-${block.type}-${index}`}
              className="mt-2 space-y-3"
            >
              {block.items.map((item) => (
                <li
                  key={item}
                  className="rounded-2xl border border-[var(--border)] bg-[#f3ede2] px-4 py-3 text-[var(--ink)]"
                >
                  <GuideRichText text={item} />
                </li>
              ))}
            </List>
          );
        })}
      </div>
    );
  }
  return (
    <>
      <div className="mt-4 space-y-4 text-[var(--muted)]">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph}>
            <GuideRichText text={paragraph} />
          </p>
        ))}
      </div>
      {section.bullets?.length ? (
        <ul className="mt-5 space-y-3">
          {section.bullets.map((bullet) => (
            <li key={bullet} className="rounded-2xl border border-[var(--border)] bg-[#f3ede2] px-4 py-3">
              <GuideRichText text={bullet} />
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export function generateStaticParams() {
  return homeownerGuideSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getHomeownerGuide(slug);
  if (!guide) {
    return { title: { absolute: "Naples homeowner guide | Naples List" } };
  }
  return pageSocialMetadata({
    title: guidePageTitle(guide),
    description: guide.description,
    path: `/guides/${guide.slug}`,
    type: "article",
    publishedTime: guide.datePublished,
  });
}

export default async function HomeownerGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getHomeownerGuide(slug);
  if (!guide) notFound();

  const articleLd = guideArticleJsonLd(guide);
  const faqLd = categoryFaqJsonLd(guide.faqs);
  const howToLd = guide.howToSteps?.length ? guideHowToJsonLd({
    slug: guide.slug,
    title: guide.title,
    howToSteps: guide.howToSteps,
  }) : null;
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Guides", path: "/guides" },
    { name: guide.title, path: `/guides/${guide.slug}` },
  ]);
  const listedPros = guide.listedProsCategory
    ? vendorsInCategory(
        publishedSeedPublicVendors(),
        slugToCategory(guide.listedProsCategory, seedServiceCategories()) ??
          guide.listedProsCategory,
      )
    : [];
  const related = (guide.relatedGuideSlugs?.length
    ? guide.relatedGuideSlugs
        .map((relatedSlug) => getHomeownerGuide(relatedSlug))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
    : listHomeownerGuides()
        .filter((item) => item.slug !== guide.slug)
        .slice(0, 4));
  const existingNeighborhoods = guide.neighborhoodSlugs
    .filter((neighborhoodSlug) => neighborhoodSlug !== CROSS_LINK_HIDDEN_NEIGHBORHOOD_SLUG)
    .map((neighborhoodSlug) => getNeighborhood(neighborhoodSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      {howToLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(howToLd) }}
        />
      ) : null}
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
                <Link href="/guides" className="underline">
                  Guides
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{guide.title}</li>
            </ol>
          </nav>
          <p className="eyebrow mt-6">{guide.eyebrow ?? guide.tags.join(" · ")}</p>
          <h1 className="mt-3 max-w-4xl font-serif text-5xl md:text-6xl">{guide.title}</h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            <GuideRichText text={guide.intro} />
          </p>
          <p className="mt-4 text-sm text-[var(--muted)]">{guide.readMinutes} min read</p>
          {guide.quickAnswer ? (
            <aside id="quick-answer" className="card mt-8 max-w-3xl p-6">
              <p className="eyebrow">Quick Answer</p>
              <p className="mt-3 text-lg text-[var(--muted)]">
                <GuideRichText text={guide.quickAnswer} />
              </p>
            </aside>
          ) : null}
        </div>
      </section>
      <section className="container-nl space-y-8 py-12">
        {guide.priceTable?.length ? (
          <article className="card p-8">
            <p className="eyebrow">Typical Naples price range context</p>
            <h2 className="mt-2 font-serif text-3xl">What this work often costs locally</h2>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-3 pr-4 text-sm font-medium text-[var(--muted)]">Service</th>
                    <th className="py-3 text-sm font-medium text-[var(--muted)]">
                      Typical Naples / Collier County market range
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {guide.priceTable.map((item) => (
                    <tr key={item.label} className="border-b border-[var(--border)]">
                      <td className="py-3 pr-4">{item.label}</td>
                      <td className="py-3 font-serif text-xl">{item.range}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {guide.priceDisclaimer ? (
              <p className="mt-5 text-sm text-[var(--muted)]">{guide.priceDisclaimer}</p>
            ) : null}
          </article>
        ) : null}
        {guide.ranges?.length ? (
          <article className="card p-8">
            <p className="eyebrow">Typical Naples price range context</p>
            <h2 className="mt-2 font-serif text-3xl">What this work often costs locally</h2>
            <dl className="mt-6 grid gap-4 md:grid-cols-2">
              {guide.ranges.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--ivory)] p-4"
                >
                  <dt className="text-sm text-[var(--muted)]">{item.label}</dt>
                  <dd className="mt-1 font-serif text-2xl">{item.range}</dd>
                </div>
              ))}
            </dl>
            {guide.priceDisclaimer ? (
              <p className="mt-5 text-sm text-[var(--muted)]">{guide.priceDisclaimer}</p>
            ) : null}
          </article>
        ) : null}

        {guide.sections.map((section) => (
          <article key={section.heading} className="card p-8">
            <h2 className="font-serif text-3xl">{section.heading}</h2>
            <GuideSectionBody section={section} />
          </article>
        ))}

        {listedPros.length ? (
          <section>
            <p className="eyebrow">Listed pros</p>
            <h2 className="mt-2 font-serif text-3xl">Listed pros for this work</h2>
            <div className="mt-4 grid gap-5">
              {listedPros.map((vendor) => (
                <VendorCard key={vendor.id} vendor={vendor} />
              ))}
            </div>
          </section>
        ) : null}

        <article className="card p-8">
          <p className="eyebrow">Matching local trades</p>
          <h2 className="mt-2 font-serif text-3xl">Browse Naples pros for this work</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {guide.categorySlugs.map((categorySlug) => (
              <Link
                key={categorySlug}
                href={`/services/category/${categorySlug}`}
                className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {slugToCategory(categorySlug, seedServiceCategories()) ?? categorySlug}
              </Link>
            ))}
          </div>
        </article>

        {existingNeighborhoods.length ? (
        <article className="card p-8">
          <p className="eyebrow">Neighborhood hubs</p>
          <h2 className="mt-2 font-serif text-3xl">Related Naples neighborhoods</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {existingNeighborhoods.map((neighborhood) => (
                <Link
                  key={neighborhood.slug}
                  href={`/neighborhoods/${neighborhood.slug}`}
                  className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
                >
                  {neighborhood.name}
                </Link>
            ))}
          </div>
        </article>
        ) : null}

        <section>
          <p className="eyebrow">Homeowner FAQs</p>
          <h2 className="mt-2 font-serif text-3xl">Questions Naples owners actually ask</h2>
          <div className="mt-4 space-y-4">
            {guide.faqs.map((faq) => (
              <article key={faq.question} className="card p-6">
                <h3 className="font-serif text-2xl">{faq.question}</h3>
                <p className="mt-3 text-[var(--muted)]">
                  <GuideRichText text={faq.answer} />
                </p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <p className="eyebrow">More guides</p>
          <h2 className="mt-2 font-serif text-3xl">Keep reading</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {related.map((item) => (
              <Link
                key={item.slug}
                href={`/guides/${item.slug}`}
                className="max-w-full rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
              >
                {item.title}
              </Link>
            ))}
            <Link
              href="/guides"
              className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
            >
              All guides
            </Link>
            <Link
              href="/services"
              className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
            >
              Home services
            </Link>
          </div>
          <p className="mt-6 text-[var(--muted)]">
            Questions about this guide? Email{" "}
            <PublicEmailLink className="text-[var(--teal)] underline" />.
          </p>
        </section>
      </section>
    </PublicShell>
  );
}

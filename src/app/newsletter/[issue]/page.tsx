import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { NewsletterIssueArticle } from "@/components/site/NewsletterIssueArticle";
import { PublicShell } from "@/components/site/PublicShell";
import { getIssue, publishedNewsletterIssues, shouldRedirectNewsletterSlug } from "@/lib/newsletter";
import { buildBreadcrumbJsonLd, newsletterArticleJsonLd } from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

export function generateStaticParams() {
  return publishedNewsletterIssues().map((issue) => ({ issue: issue.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ issue: string }>;
}): Promise<Metadata> {
  const { issue: slug } = await params;
  const issue = getIssue(slug);
  if (!issue) {
    return { title: { absolute: "Wednesday Newsletter | Naples List" } };
  }

  return pageSocialMetadata({
    title: issue.seoTitle,
    description: issue.description,
    path: `/newsletter/${issue.slug}`,
    type: "article",
    publishedTime: issue.isoDate,
  });
}

export default async function NewsletterIssuePage({
  params,
}: {
  params: Promise<{ issue: string }>;
}) {
  const { issue: slug } = await params;
  if (shouldRedirectNewsletterSlug(slug)) permanentRedirect("/newsletter");
  const issue = getIssue(slug);
  if (!issue) permanentRedirect("/newsletter");

  const jsonLd = newsletterArticleJsonLd(issue);
  const published = publishedNewsletterIssues();
  const index = published.findIndex((item) => item.slug === issue.slug);
  const previous = index > 0 ? published[index - 1] : null;
  const next = index >= 0 && index < published.length - 1 ? published[index + 1] : null;
  const related =
    issue.number === 1
      ? [
          ["/guides/snowbird-house-closing-checklist", "Snowbird house-closing checklist"],
          ["/guides/air-duct-dryer-vent-cleaning-cost", "Air duct and dryer vent cleaning cost"],
          ["/guides/hurricane-shutters-cost", "Hurricane shutters cost"],
        ]
      : [
          ["/guides/air-duct-dryer-vent-cleaning-cost", "Air duct and dryer vent cleaning cost"],
          ["/guides/ac-repair-hvac-service-cost", "AC repair and HVAC service cost"],
        ];
  const breadcrumbLd = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Newsletter", path: "/newsletter" },
    { name: `Issue #${issue.number}`, path: `/newsletter/${issue.slug}` },
  ]);

  return (
    <PublicShell>
      <section className="container-nl py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-sm text-[var(--muted)]">
          <Link href="/">Home</Link> / <Link href="/newsletter">Newsletter</Link> / Issue #{issue.number}
        </nav>
        <Link href="/newsletter" className="newsletter-back-link">
          Back to the Wednesday archive
        </Link>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
        />
        <div className="mt-8">
          <NewsletterIssueArticle issue={issue} />
        </div>
        <section className="mt-10">
          <h2 className="font-serif text-3xl">Related guides</h2>
          <ul className="mt-4 space-y-2">
            {related.map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="text-[var(--teal)] underline">{label}</Link>
              </li>
            ))}
          </ul>
        </section>
        <p className="mt-8 flex flex-wrap gap-4">
          {previous ? <Link href={`/newsletter/${previous.slug}`}>Previous issue</Link> : null}
          {next ? <Link href={`/newsletter/${next.slug}`}>Next issue</Link> : null}
        </p>
      </section>
    </PublicShell>
  );
}

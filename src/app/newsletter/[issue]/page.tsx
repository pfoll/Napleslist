import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { NewsletterIssueArticle } from "@/components/site/NewsletterIssueArticle";
import { PublicShell } from "@/components/site/PublicShell";
import { newsletterIssueUrl, newsletterIssues } from "@/data/newsletter";
import { getIssue, shouldRedirectNewsletterSlug } from "@/lib/newsletter";
import { newsletterArticleJsonLd } from "@/lib/seo";

export function generateStaticParams() {
  return newsletterIssues.map((issue) => ({ issue: issue.slug }));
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

  const title = `${issue.title} | Naples List`;
  const url = newsletterIssueUrl(issue.slug);

  return {
    title: { absolute: title },
    description: issue.description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: issue.description,
      url,
      siteName: "Naples List",
      locale: "en_US",
      type: "article",
      publishedTime: issue.isoDate,
    },
    twitter: {
      card: "summary",
      title,
      description: issue.description,
    },
  };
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

  return (
    <PublicShell>
      <section className="container-nl py-10 md:py-14">
        <Link href="/newsletter" className="newsletter-back-link">
          Back to the Wednesday archive
        </Link>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <div className="mt-8">
          <NewsletterIssueArticle issue={issue} />
        </div>
      </section>
    </PublicShell>
  );
}

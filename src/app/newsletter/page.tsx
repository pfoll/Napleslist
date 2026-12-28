import type { Metadata } from "next";
import Link from "next/link";
import { NewsletterSubscribeCard } from "@/components/site/NewsletterSubscribeCard";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { PublicShell } from "@/components/site/PublicShell";
import { estimateReadMinutes, newsletterIssues } from "@/data/newsletter";
import { newsletterArchiveJsonLd } from "@/lib/seo";
import { pageSocialMetadata } from "@/lib/social-metadata";

export const metadata: Metadata = pageSocialMetadata({
  title: "Wednesday Newsletter | Naples List",
  description:
    "The Wednesday homeowner letter for Naples and Collier County. Seasonal house checks, local trade context, and the current issue archive.",
  path: "/newsletter",
});

export default function NewsletterArchivePage() {
  const jsonLd = newsletterArchiveJsonLd();

  return (
    <PublicShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="newsletter-archive-hero">
        <div className="container-nl">
          <p className="eyebrow">The Wednesday Letter</p>
          <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-[1.05] md:text-6xl">
            Homeowner notes for the week Naples fills back in.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-[var(--muted)]">
            A short Wednesday letter for Collier County homeowners. Practical house checks, honest local math, and a curated path to trusted trades.
          </p>
        </div>
      </section>

      <section className="container-nl py-12 md:py-16">
        <div className="grid gap-8">
          {newsletterIssues
            .slice()
            .reverse()
            .map((issue) => (
              <article key={issue.slug} className="newsletter-archive-card">
                <p className="newsletter-badge">
                  Issue #{issue.number} · {issue.weekdayDateLabel}
                </p>
                <h2 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">
                  {issue.title}
                </h2>
                <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">{issue.intro}</p>
                <p className="newsletter-meta mt-4">
                  {estimateReadMinutes(issue)} min read · Naples homeowners
                </p>
                <Link href={`/newsletter/${issue.slug}`} className="btn btn-teal mt-6">
                  Read Issue #{issue.number}
                </Link>
              </article>
            ))}
        </div>

        <p className="mt-10 text-[var(--muted)]">
          Corrections, reader tips, or a local pro we should know about? Email{" "}
          <PublicEmailLink className="text-[var(--teal)] underline" />.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <NewsletterSubscribeCard
            id="archive-email"
            title="Subscribe"
            body="A short Wednesday note for Naples homeowners looking for trusted local pros and practical house updates."
            source="newsletter-archive"
          />
          <PresentingSponsorCard
            kicker="Newsletter Presenting Sponsor"
            title="One sponsor. One month. No clutter."
            body="The Wednesday letter has a single presenting sponsor slot, priced for a serious local partner."
            cta="Sponsor an issue"
          />
        </div>
      </section>
    </PublicShell>
  );
}

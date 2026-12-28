import Link from "next/link";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { PresentingSponsorCard } from "@/components/site/PresentingSponsorCard";
import { PublicShell } from "@/components/site/PublicShell";
import { newsletterIssues } from "@/data/newsletter-meta";

export const metadata = { title: "Wednesday Newsletter" };

export default function NewsletterArchivePage() {
  return (
    <PublicShell>
      <section className="band-linen py-16">
        <div className="container-nl">
          <p className="eyebrow">The Weekly List</p>
          <h1 className="mt-3 font-serif text-5xl md:text-6xl">Wednesday archive</h1>
          <p className="mt-4 max-w-3xl text-lg text-[var(--muted)]">
            The Wednesday letter for Naples homeowners: trusted local home-service pros, seasonal house notes, and the local updates worth keeping.
          </p>
        </div>
      </section>
      <section className="container-nl py-12">
        <div className="grid gap-5">
          {newsletterIssues
            .slice()
            .reverse()
            .map((issue) => (
              <article key={issue.slug} className="card p-7">
                <p className="eyebrow">Issue #{issue.number}</p>
                <h2 className="mt-2 font-serif text-3xl">{issue.dateLabel}</h2>
                <p className="mt-3 text-[var(--muted)]">{issue.intro}</p>
                <Link href={`/newsletter/${issue.slug}`} className="btn btn-teal mt-5">
                  Read issue
                </Link>
              </article>
            ))}
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="card p-8">
            <h2 className="font-serif text-3xl">Subscribe</h2>
            <p className="mt-3 text-[var(--muted)]">
              A short Wednesday note for Naples homeowners looking for trusted local pros and practical house updates.
            </p>
            <NewsletterForm id="archive-email" />
          </div>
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

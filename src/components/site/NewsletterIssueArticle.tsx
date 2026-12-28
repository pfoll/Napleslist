import Link from "next/link";
import { NewsletterSubscribeCard } from "@/components/site/NewsletterSubscribeCard";
import { PublicEmailLink } from "@/components/site/PublicEmailLink";
import { estimateReadMinutes } from "@/data/newsletter";
import type { NewsletterIssue } from "@/lib/types";

export function NewsletterIssueArticle({ issue }: { issue: NewsletterIssue }) {
  const readMinutes = estimateReadMinutes(issue);

  return (
    <article className="newsletter-issue">
      <header className="newsletter-masthead">
        <p className="eyebrow">The Wednesday Letter</p>
        <p className="newsletter-badge">
          Issue #{issue.number} · {issue.weekdayDateLabel}
        </p>
        <h1 className="newsletter-title">{issue.title}</h1>
        <p className="newsletter-dek">{issue.intro}</p>
        <p className="newsletter-meta">{readMinutes} min read · Naples homeowners</p>
      </header>

      <section className="newsletter-section">
        <p className="eyebrow">The Opening Hook</p>
        <h2 className="newsletter-section-title">{issue.openingTitle}</h2>
        {issue.opening.map((paragraph) => (
          <p key={paragraph} className="newsletter-copy">
            {paragraph}
          </p>
        ))}
      </section>

      {issue.story ? (
        <section className="newsletter-callout newsletter-callout-check">
          <p className="eyebrow">{issue.story.kicker}</p>
          <h2 className="newsletter-section-title">{issue.story.title}</h2>
          <p className="newsletter-copy">{issue.story.intro}</p>
          <ol className="newsletter-check-list">
            {issue.story.items.map((item, index) => (
              <li key={item.title} className="newsletter-check-item">
                <p className="newsletter-check-index">0{index + 1}</p>
                <div>
                  <h3 className="newsletter-check-title">{item.title}</h3>
                  {item.body.map((paragraph) => (
                    <p key={paragraph} className="newsletter-copy">
                      {paragraph}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="newsletter-callout newsletter-callout-check">
        <p className="eyebrow">{issue.homeownerCheck.kicker}</p>
        <h2 className="newsletter-section-title">{issue.homeownerCheck.title}</h2>
        <p className="newsletter-copy">{issue.homeownerCheck.intro}</p>
        <ol className="newsletter-check-list">
          {issue.homeownerCheck.items.map((item, index) => (
            <li key={item.title} className="newsletter-check-item">
              <p className="newsletter-check-index">0{index + 1}</p>
              <div>
                <h3 className="newsletter-check-title">{item.title}</h3>
                {item.body.map((paragraph) => (
                  <p key={paragraph} className="newsletter-copy">
                    {paragraph}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="newsletter-callout newsletter-callout-numbers">
        <p className="eyebrow">{issue.byTheNumbers.kicker}</p>
        <h2 className="newsletter-section-title">{issue.byTheNumbers.title}</h2>
        <dl className="newsletter-stat-grid">
          {issue.byTheNumbers.stats.map((stat) => (
            <div key={stat.label} className="newsletter-stat">
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
        {issue.byTheNumbers.body.map((paragraph) => (
          <p key={paragraph} className="newsletter-copy">
            {paragraph}
          </p>
        ))}
        <p className="newsletter-copy">
          Look up a license at{" "}
          <a
            href="https://www.myfloridalicense.com/wl11.asp"
            target="_blank"
            rel="noreferrer"
            className="newsletter-inline-link"
          >
            myfloridalicense.com
          </a>
          .
        </p>
      </section>

      <section className="newsletter-section">
        <p className="eyebrow">{issue.localProRadar.kicker}</p>
        <h2 className="newsletter-section-title">{issue.localProRadar.title}</h2>
        {issue.localProRadar.body.map((paragraph) => (
          <p key={paragraph} className="newsletter-copy">
            {paragraph}
          </p>
        ))}
        <div className="newsletter-radar-grid">
          {issue.localProRadar.links.map((link) => (
            <Link key={link.href} href={link.href} className="newsletter-radar-card">
              <p className="newsletter-radar-label">{link.label}</p>
              <p className="newsletter-radar-blurb">{link.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      <NewsletterSubscribeCard id="issue-email" source="newsletter-issue" />
      <p className="newsletter-copy mt-8">
        Corrections and reader tips:{" "}
        <PublicEmailLink className="newsletter-inline-link" />.
      </p>
    </article>
  );
}

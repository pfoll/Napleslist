import Link from "next/link";
import { notFound } from "next/navigation";
import { NewsletterForm } from "@/components/site/NewsletterForm";
import { PublicShell } from "@/components/site/PublicShell";
import { newsletterIssues } from "@/data/newsletter-meta";
import { getIssue, readIssueHtml } from "@/lib/newsletter";

export function generateStaticParams() {
  return newsletterIssues.map((issue) => ({ issue: issue.slug }));
}

export default async function NewsletterIssuePage({
  params,
}: {
  params: Promise<{ issue: string }>;
}) {
  const { issue: slug } = await params;
  const issue = getIssue(slug);
  if (!issue) notFound();
  const html = await readIssueHtml(issue);

  return (
    <PublicShell>
      <section className="container-nl py-12">
        <Link href="/newsletter" className="text-[var(--teal)] underline">
          Back to the archive
        </Link>
        <p className="eyebrow mt-6">Issue #{issue.number}</p>
        <h1 className="mt-2 font-serif text-5xl">{issue.dateLabel}</h1>
        <div
          className="card mt-8 overflow-x-auto p-4 md:p-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <div className="card mt-10 p-8">
          <h2 className="font-serif text-3xl">Get next Wednesday&apos;s list</h2>
          <NewsletterForm id="issue-email" />
        </div>
      </section>
    </PublicShell>
  );
}

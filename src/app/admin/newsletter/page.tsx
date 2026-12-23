import Link from "next/link";
import { missingIssueNote, newsletterIssues } from "@/data/newsletter-meta";

export default function AdminNewsletterPage() {
  return (
    <div className="space-y-6">
      <section className="studio-panel p-5">
        <p className="studio-kicker">Wednesday checklist</p>
        <h2 className="mt-2 font-serif text-3xl">Upcoming issue sign-off</h2>
        <ul className="mt-4 space-y-2 text-sm">
          <li>Source openings, beach conditions, and events. Do not invent dates.</li>
          <li>Choose a vendor spotlight only after reputation exceptions are cleared.</li>
          <li>Leave the presenting sponsor slot empty until a partner is confirmed.</li>
          <li>Patrick signs off before anything is pasted into Beehiiv.</li>
        </ul>
        <p className="mt-4 text-sm text-[#C5A059]">{missingIssueNote}</p>
      </section>
      <section className="studio-panel p-5">
        <h2 className="font-serif text-2xl">Recovered issues</h2>
        <div className="mt-4 grid gap-3">
          {newsletterIssues.map((issue) => (
            <Link key={issue.slug} href={`/newsletter/${issue.slug}`} className="rounded-lg border border-[#2a353a] px-4 py-3 no-underline">
              Issue #{issue.number} · {issue.dateLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

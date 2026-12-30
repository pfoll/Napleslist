import Link from "next/link";
import { newsletterIssues } from "@/data/newsletter";
import { requireStudioPage } from "@/lib/admin-auth";
import { listSubscribers } from "@/lib/store";

export default async function AdminNewsletterPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  const subscribers = await listSubscribers();

  return (
    <div className="space-y-6">
      <section className="studio-panel p-5">
        <p className="studio-kicker">Live list</p>
        <h2 className="mt-2 font-serif text-3xl">Wednesday subscribers</h2>
        <p className="mt-3 text-sm text-[#9bb0b6]">
          {subscribers.length} {subscribers.length === 1 ? "subscriber" : "subscribers"} on the live store.
        </p>
        {subscribers.length ? (
          <ul className="mt-4 space-y-2 text-sm">
            {subscribers.map((subscriber) => (
              <li key={subscriber.id} className="rounded-lg border border-[#2a353a] px-4 py-3">
                <div>{subscriber.email}</div>
                <div className="text-xs text-[#9bb0b6]">
                  {subscriber.name ? `${subscriber.name} · ` : ""}
                  {subscriber.source ?? "website"} · {subscriber.createdAt}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-[#9bb0b6]">No live signups yet.</p>
        )}
      </section>
      <section className="studio-panel p-5">
        <p className="studio-kicker">Wednesday checklist</p>
        <h2 className="mt-2 font-serif text-3xl">Upcoming issue sign-off</h2>
        <ul className="mt-4 space-y-2 text-sm">
          <li>Source openings, beach conditions, and events. Do not invent dates.</li>
          <li>Choose a vendor spotlight only after reputation exceptions are cleared.</li>
          <li>Leave the presenting sponsor slot empty until a partner is confirmed.</li>
          <li>Patrick signs off before anything is pasted into Beehiiv.</li>
        </ul>
      </section>
      <section className="studio-panel p-5">
        <h2 className="font-serif text-2xl">Published web issues</h2>
        <div className="mt-4 grid gap-3">
          {newsletterIssues.map((issue) => (
            <Link key={issue.slug} href={`/newsletter/${issue.slug}`} className="rounded-lg border border-[#2a353a] px-4 py-3 no-underline">
              Issue #{issue.number} · {issue.title} · {issue.dateLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

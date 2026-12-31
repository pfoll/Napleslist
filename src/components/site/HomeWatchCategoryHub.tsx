import Link from "next/link";

export function HomeWatchCategoryHub({ vendorCount }: { vendorCount: number }) {
  return (
    <section className="space-y-6" aria-labelledby="home-watch-hub-heading">
      <div>
        <p className="eyebrow">Collier County Home Watch</p>
        <h2 id="home-watch-hub-heading" className="mt-2 font-serif text-4xl">
          Seasonal and storm checks for empty Naples homes
        </h2>
        <p className="mt-4 max-w-3xl text-[var(--muted)]">
          Home Watch is the scheduled visit that checks cooling, water, security,
          and storm prep while a seasonal house sits empty. Naples List lists a
          pro only after editorial review. This page does not invent companies.
        </p>
      </div>

      {vendorCount === 0 ? (
        <article className="card p-8">
          <p className="eyebrow">Honest directory status</p>
          <h3 className="mt-2 font-serif text-3xl">
            No public Home Watch listings are live yet
          </h3>
          <p className="mt-3 max-w-3xl text-[var(--muted)]">
            The current Naples List catalog has zero active Home Watch vendors.
            When a Collier County Home Watch business is listed, the public card
            will appear here. Until then, use the hiring checks below and the
            cost guide before you hand over keys.
          </p>
        </article>
      ) : null}

      <article className="card p-8">
        <p className="eyebrow">Naples List vetting standard</p>
        <h3 className="mt-2 font-serif text-3xl">
          What we look for in a Collier County Home Watch pro
        </h3>
        <ul className="mt-5 space-y-3">
          {[
            "NHWA accreditation when the company claims it, confirmed on the NHWA directory.",
            "General liability insurance and a surety bond, confirmed with the insurer.",
            "An active Florida business on Sunbiz, with principals who match the contact.",
            "A written visit checklist covering AC, humidity, plumbing, security, and the lanai.",
            "Seasonal coverage through summer vacancy, plus pre-storm and post-storm inspections.",
            "Timestamped photo reports after every visit. Naples List does not independently verify every claimed credential.",
          ].map((item) => (
            <li key={item} className="flex gap-3">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--teal)]"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </article>

      <article className="card p-8">
        <p className="eyebrow">Homeowner next steps</p>
        <h3 className="mt-2 font-serif text-3xl">
          Price the visits, then hire against a written checklist
        </h3>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Read local per-visit and storm-check ranges, then apply if you run a
          founding Home Watch route in Collier County.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/guides/home-watch-cost"
            className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
          >
            Home Watch cost guide
          </Link>
          <Link
            href="/for-vendors"
            className="shrink-0 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--ivory)] px-4 py-2 text-sm font-medium no-underline"
          >
            Founding Home Watch pros can apply
          </Link>
        </div>
      </article>
    </section>
  );
}

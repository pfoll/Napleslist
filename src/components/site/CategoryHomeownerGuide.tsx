import type { CategoryGuide } from "@/data/category-guides";

export function CategoryHomeownerGuide({ guide }: { guide: CategoryGuide }) {
  return (
    <section
      className="space-y-6"
      aria-labelledby="homeowner-guide-heading"
    >
      <div>
        <p className="eyebrow">Naples homeowner guide</p>
        <h2 id="homeowner-guide-heading" className="mt-2 font-serif text-4xl">
          {guide.title}
        </h2>
        <p className="mt-4 max-w-3xl text-[var(--muted)]">{guide.intro}</p>
      </div>

      <article className="card p-8">
        <p className="eyebrow">Typical Naples price range context</p>
        <h3 className="mt-2 font-serif text-3xl">What this work often costs locally</h3>
        <p className="mt-3 text-[var(--muted)]">{guide.priceIntro}</p>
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
        <p className="mt-5 text-sm text-[var(--muted)]">{guide.priceDisclaimer}</p>
      </article>

      <article className="card p-8">
        <p className="eyebrow">Collier County and Florida</p>
        <h3 className="mt-2 font-serif text-3xl">
          What to check before hiring in Collier County / Florida
        </h3>
        <ul className="mt-5 space-y-3">
          {guide.hiringChecklist.map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--teal)]" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </article>

      <article className="card p-8">
        <p className="eyebrow">Homeowner FAQs</p>
        <h3 className="mt-2 font-serif text-3xl">Questions Naples owners actually ask</h3>
        <div className="mt-5 divide-y divide-[var(--border)]">
          {guide.faqs.map((faq) => (
            <details key={faq.question} className="group py-4">
              <summary className="cursor-pointer list-none font-medium marker:content-none">
                <span className="flex items-start justify-between gap-4">
                  {faq.question}
                  <span
                    aria-hidden="true"
                    className="mt-1 text-[var(--teal)] transition group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-[var(--muted)]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </article>
    </section>
  );
}

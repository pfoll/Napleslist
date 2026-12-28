import { NewsletterForm } from "@/components/site/NewsletterForm";

export function NewsletterSubscribeCard({
  id,
  title = "Get the Wednesday homeowner letter",
  body = "One short note for Naples homeowners. Seasonal house checks, local trade context, and no sold-out inbox.",
  source = "newsletter",
  category,
}: {
  id: string;
  title?: string;
  body?: string;
  source?: string;
  category?: string;
}) {
  return (
    <aside className="card overflow-hidden">
      <div className="border-b border-[var(--border)] bg-[var(--linen)] px-8 py-5">
        <p className="eyebrow">Subscribe</p>
        <h2 className="mt-2 font-serif text-3xl">{title}</h2>
      </div>
      <div className="p-8">
        <p className="text-[var(--muted)]">{body}</p>
        <NewsletterForm id={id} source={source} category={category} />
      </div>
    </aside>
  );
}

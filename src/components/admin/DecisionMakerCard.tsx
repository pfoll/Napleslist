import type { DecisionMakerCardModel } from "@/lib/outreach-channel";

export function DecisionMakerCard({
  model,
  testId = "decision-maker-card",
}: {
  model: DecisionMakerCardModel;
  testId?: string;
}) {
  return (
    <section
      className="rounded-[14px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-3.5"
      data-testid={testId}
      aria-label="Decision maker"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="studio-kicker">Decision Maker</p>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            model.verified
              ? "bg-[rgba(14,86,100,0.12)] text-[var(--nl-teal)]"
              : "bg-[var(--nl-gold-tint)] text-[var(--nl-gold-ink)]"
          }`}
          data-testid="decision-maker-badge"
        >
          {model.badge}
        </span>
      </div>

      {model.verified && model.name ? (
        <div className="mt-2">
          <p className="text-[14px] font-semibold text-[var(--nl-ink)]" data-testid="decision-maker-name">
            {model.name}
            {model.title ? (
              <span className="ml-1.5 text-[12.5px] font-medium text-[var(--nl-ink-2)]">
                · {model.title}
              </span>
            ) : null}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-[13px] text-[var(--nl-ink-2)]">
          Company contact on file
          {model.enrichNote ? (
            <span className="ml-1.5 text-[12px] text-[var(--nl-ink-3)]">
              · {model.enrichNote}
            </span>
          ) : null}
        </p>
      )}

      <dl className="mt-2.5 grid gap-1.5 text-[12.5px]">
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-[var(--nl-ink-3)]">Direct email</dt>
          <dd className="studio-mono text-[var(--nl-ink)]" data-testid="decision-maker-email">
            {model.email ?? "Not recorded"}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt className="text-[var(--nl-ink-3)]">Direct phone</dt>
          <dd className="studio-mono text-[var(--nl-ink)]" data-testid="decision-maker-phone">
            {model.phone ?? "Not recorded"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

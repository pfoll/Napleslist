import type { DecisionMakerCardModel } from "@/lib/outreach-channel";

function emailTypeBadgeClass(badge: string | null | undefined): string {
  if (badge === "Direct Email") {
    return "bg-[rgba(14,86,100,0.14)] text-[var(--nl-teal)]";
  }
  if (badge === "Office Email") {
    return "bg-[rgba(196,149,90,0.18)] text-[var(--nl-gold-ink)]";
  }
  if (badge === "Phone-only · Quo") {
    return "bg-[rgba(14,86,100,0.08)] text-[var(--nl-ink-2)]";
  }
  return "bg-[var(--nl-gold-tint)] text-[var(--nl-gold-ink)]";
}

export function DecisionMakerCard({
  model,
  testId = "decision-maker-card",
}: {
  model: DecisionMakerCardModel;
  testId?: string;
}) {
  const channelLabel = model.savedDraftLabel ?? model.emailTypeBadge;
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
        {channelLabel ? (
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${emailTypeBadgeClass(
              model.savedDraftLabel ? "Direct Email" : model.emailTypeBadge,
            )}`}
            data-testid="decision-maker-email-type"
            data-channel={model.channel}
          >
            {channelLabel}
          </span>
        ) : null}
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
          <dt className="text-[var(--nl-ink-3)]">
            {model.emailTypeBadge === "Direct Email"
              ? "Direct email"
              : model.emailTypeBadge === "Office Email"
                ? "Office email"
                : "Email"}
          </dt>
          <dd className="studio-mono min-w-0 break-all text-[var(--nl-ink)]" data-testid="decision-maker-email">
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

      {model.personalizationHook ? (
        <div
          className="mt-3 rounded-[12px] border border-[var(--nl-border)] bg-white p-3"
          data-testid="personalization-hook-card"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--nl-ink-3)]">
            Personalization hook
          </p>
          <p className="mt-1.5 text-[12.5px] leading-5 text-[var(--nl-ink-2)]">
            {model.personalizationHook}
          </p>
        </div>
      ) : null}
    </section>
  );
}

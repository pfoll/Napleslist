import { StandingRuleForm } from "@/components/admin/StandingRuleForm";
import { WeightsTuner } from "@/components/admin/WeightsTuner";
import { requireStudioPage } from "@/lib/admin-auth";
import {
  EXCEPTION_TYPES,
  exceptionTypeLabel,
} from "@/lib/exception-type-label";
import { resolveStudioEntityLabel } from "@/lib/studio-learning-loop";
import { formatStudioLedgerDateTime } from "@/lib/studio-dates";
import {
  autonomyFor,
  conversionSignals,
  getWeights,
  listDecisions,
  listExceptions,
  listRules,
  listVendors,
} from "@/lib/store";

const CHANNEL_LABELS: Record<string, string> = {
  phone_call: "Phone call",
  email: "Email",
  sms: "SMS",
  in_person: "In person",
  voicemail: "Voicemail",
};

export default async function MemoryPage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  const [decisions, rules, weights, conversion, vendors, exceptions] =
    await Promise.all([
      listDecisions(),
      listRules(),
      getWeights(),
      conversionSignals(),
      listVendors(),
      listExceptions(),
    ]);
  const meters = await Promise.all(
    EXCEPTION_TYPES.map(async (type) => [type, await autonomyFor(type)] as const),
  );

  return (
    <div className="space-y-6">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {meters.map(([type, meter]) => {
          const pct = Math.round((meter.consistentDecisions / meter.threshold) * 100);
          return (
            <div key={type} className="studio-panel flex items-center gap-4 p-4">
              <div
                className="grid h-16 w-16 place-items-center rounded-full"
                style={{ background: `conic-gradient(#d4af6a ${pct}%, rgba(255,255,255,0.08) 0)` }}
              >
                <div className="studio-mono grid h-11 w-11 place-items-center rounded-full bg-[#0f151a] text-xs">
                  {pct}
                </div>
              </div>
              <div>
                <p className="studio-kicker">{exceptionTypeLabel(type)}</p>
                <p className="mt-1 text-sm font-semibold">{meter.label}</p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Channel & trade conversion signals</p>
        <h2 className="mt-2 font-serif text-3xl">What actually converts in Naples</h2>
        <p className="mt-2 text-sm text-[#8aa0a8]">
          Reply and interest rates from logged calls, emails, and other touchpoints. Grok Bot inherits these signals with the decision ledger.
        </p>
        {conversion.interactionCount === 0 ? (
          <p className="mt-4 text-[#8aa0a8]">No interactions logged yet. Record a call or email to start the learning loop.</p>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-[#d4af6a]">By channel</p>
              <ul className="mt-2 space-y-2 text-sm">
                {conversion.byChannel.map((bucket) => (
                  <li key={bucket.key} className="rounded-xl border border-white/10 px-3 py-2">
                    {CHANNEL_LABELS[bucket.key] ?? bucket.key} · {bucket.rate}% interest · {bucket.positive}/{bucket.total}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-sm text-[#d4af6a]">By trade</p>
              <ul className="mt-2 space-y-2 text-sm">
                {conversion.byCategory.map((bucket) => (
                  <li key={bucket.key} className="rounded-xl border border-white/10 px-3 py-2">
                    {bucket.key} · {bucket.rate}% interest · {bucket.positive}/{bucket.total}
                  </li>
                ))}
              </ul>
            </div>
            {conversion.recentLessons.length ? (
              <div className="md:col-span-2">
                <p className="text-sm text-[#d4af6a]">Recent lessons learned</p>
                <ul className="mt-2 space-y-2 text-sm">
                  {conversion.recentLessons.map((lesson) => (
                    <li key={lesson} className="rounded-xl border border-white/10 px-3 py-2">
                      {lesson}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Inherited scoring weights</p>
        <h2 className="mt-2 font-serif text-3xl">Patrick&apos;s prioritization math</h2>
        <WeightsTuner initialWeights={weights} />
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Standing rules</p>
        <h2 className="mt-2 font-serif text-3xl">What agents may graduate to</h2>
        <StandingRuleForm />
        {rules.length === 0 ? (
          <p className="mt-4 text-[#8aa0a8]">No standing rules yet. Promote a triage decision to teach the next agent.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {rules.map((rule) => (
              <li key={rule.id} className="rounded-xl border border-white/10 p-3">
                <p className="text-sm text-[#d4af6a]">
                  {exceptionTypeLabel(rule.exceptionType)}
                </p>
                <p>{rule.rule}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Decision ledger</p>
        <h2 className="mt-2 font-serif text-3xl">Patrick&apos;s recorded calls</h2>
        {decisions.length === 0 ? (
          <p className="mt-4 text-[#8aa0a8]">The ledger is empty until the first triage action.</p>
        ) : (
          <>
            {/* Mobile (<640px): stacked cards, no horizontal scroll. */}
            <ul
              className="mt-4 space-y-0 divide-y divide-[var(--nl-border)] border-y border-[var(--nl-border)] sm:hidden"
              data-testid="memory-ledger-cards"
            >
              {decisions.map((decision) => {
                const agentLabel =
                  decision.agentStatus && decision.agentStatus !== "idle"
                    ? decision.agentSummary ?? decision.agentStatus
                    : "-";
                const ruleLabel = decision.promotedToRule ? decision.ruleText : "-";
                return (
                  <li
                    key={decision.id}
                    className="py-3.5"
                    data-testid="memory-ledger-card"
                  >
                    <p className="studio-mono text-[12px] text-[var(--nl-ink-3)]">
                      {formatStudioLedgerDateTime(decision.timestamp)}
                    </p>
                    <p className="mt-1 text-[14px] font-semibold text-[var(--nl-ink)]">
                      {resolveStudioEntityLabel(
                        decision.entityId,
                        vendors,
                        exceptions,
                        decision.exceptionId,
                      )}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-[var(--nl-ink-2)]">
                      {exceptionTypeLabel(decision.exceptionType)}
                    </p>
                    <dl className="mt-2.5 grid gap-1.5 text-[12.5px]">
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="text-[var(--nl-ink-3)]">Decision</dt>
                        <dd className="break-words capitalize text-[var(--nl-ink)]">
                          {decision.patrickDecision}
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="text-[var(--nl-ink-3)]">Agent</dt>
                        <dd className="min-w-0 break-words text-[var(--nl-ink)]">
                          {agentLabel}
                        </dd>
                      </div>
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="text-[var(--nl-ink-3)]">Rule</dt>
                        <dd className="min-w-0 break-words text-[var(--nl-ink)]">
                          {ruleLabel}
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>

            {/* Desktop: table with restored row dividers and wrapping Decision/Agent. */}
            <div className="mt-4 hidden overflow-x-auto sm:block" data-testid="memory-ledger-table">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="text-[var(--nl-ink-3)]">
                  <tr className="border-b border-[var(--nl-border)]">
                    <th className="py-2 pr-4 font-medium">Time</th>
                    <th className="py-2 pr-4 font-medium">Type</th>
                    <th className="py-2 pr-4 font-medium">Entity</th>
                    <th className="py-2 pr-4 font-medium">Decision</th>
                    <th className="py-2 pr-4 font-medium">Agent</th>
                    <th className="py-2 font-medium">Rule</th>
                  </tr>
                </thead>
                <tbody>
                  {decisions.map((decision) => (
                    <tr key={decision.id} className="border-b border-[var(--nl-border)] align-top">
                      <td className="studio-mono whitespace-nowrap py-2.5 pr-4">
                        {formatStudioLedgerDateTime(decision.timestamp)}
                      </td>
                      <td className="py-2.5 pr-4 break-words">
                        {exceptionTypeLabel(decision.exceptionType)}
                      </td>
                      <td className="py-2.5 pr-4 break-words">
                        {resolveStudioEntityLabel(
                          decision.entityId,
                          vendors,
                          exceptions,
                          decision.exceptionId,
                        )}
                      </td>
                      <td className="py-2.5 pr-4 break-words capitalize">
                        {decision.patrickDecision}
                      </td>
                      <td className="max-w-[14rem] py-2.5 pr-4 break-words">
                        {decision.agentStatus && decision.agentStatus !== "idle"
                          ? decision.agentSummary ?? decision.agentStatus
                          : "-"}
                      </td>
                      <td className="max-w-[16rem] py-2.5 break-words">
                        {decision.promotedToRule ? decision.ruleText : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

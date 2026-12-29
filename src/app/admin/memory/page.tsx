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
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-left text-sm">
              <thead className="text-[#8aa0a8]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Time</th>
                  <th className="py-2 pr-4 font-medium">Type</th>
                  <th className="py-2 pr-4 font-medium">Entity</th>
                  <th className="min-w-[7rem] py-2 pr-4 font-medium">Decision</th>
                  <th className="min-w-[8rem] py-2 pr-4 font-medium">Agent</th>
                  <th className="min-w-[8rem] py-2 font-medium">Rule</th>
                </tr>
              </thead>
              <tbody>
                {decisions.map((decision) => (
                  <tr key={decision.id} className="border-t border-white/10 align-top">
                    <td className="studio-mono whitespace-nowrap py-2 pr-4">
                      {formatStudioLedgerDateTime(decision.timestamp)}
                    </td>
                    <td className="max-w-[9rem] py-2 pr-4 break-words">
                      {exceptionTypeLabel(decision.exceptionType)}
                    </td>
                    <td className="max-w-[12rem] py-2 pr-4 break-words">
                      {resolveStudioEntityLabel(
                        decision.entityId,
                        vendors,
                        exceptions,
                        decision.exceptionId,
                      )}
                    </td>
                    <td className="min-w-[7rem] py-2 pr-4 break-words capitalize">
                      {decision.patrickDecision}
                    </td>
                    <td className="min-w-[8rem] py-2 pr-4 break-words">
                      {decision.agentStatus && decision.agentStatus !== "idle"
                        ? decision.agentSummary ?? decision.agentStatus
                        : "-"}
                    </td>
                    <td className="min-w-[8rem] py-2 break-words">
                      {decision.promotedToRule ? decision.ruleText : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

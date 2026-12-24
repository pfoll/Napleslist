import { autonomyFor, getWeights, listDecisions, listRules } from "@/lib/store";
import { FACTOR_LABELS } from "@/lib/triage-scoring";
import type { ExceptionType, ScoringWeights } from "@/lib/types";

const TYPES: ExceptionType[] = [
  "data-license",
  "founding-pitch",
  "reputation",
  "editorial",
  "renewal",
];

const LABELS: Record<ExceptionType, string> = {
  "data-license": "Data Verification",
  "founding-pitch": "Founding Pitch",
  reputation: "Reputation Gate",
  editorial: "Editorial Sign-Off",
  renewal: "Renewal & Churn",
};

export default function MemoryPage() {
  const decisions = listDecisions();
  const rules = listRules();
  const weights = getWeights();

  return (
    <div className="space-y-6">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {TYPES.map((type) => {
          const meter = autonomyFor(type);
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
                <p className="studio-kicker">{LABELS[type]}</p>
                <p className="mt-1 text-sm font-semibold">{meter.label}</p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Inherited scoring weights</p>
        <h2 className="mt-2 font-serif text-3xl">Patrick&apos;s prioritization math</h2>
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {(Object.keys(FACTOR_LABELS) as (keyof ScoringWeights)[]).map((key) => (
            <li key={key} className="rounded-xl border border-white/10 px-3 py-2 text-sm">
              {FACTOR_LABELS[key]} · <span className="studio-mono">{weights[key].toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Standing rules</p>
        <h2 className="mt-2 font-serif text-3xl">What agents may graduate to</h2>
        {rules.length === 0 ? (
          <p className="mt-4 text-[#8aa0a8]">No standing rules yet. Promote a triage decision to teach the next agent.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {rules.map((rule) => (
              <li key={rule.id} className="rounded-xl border border-white/10 p-3">
                <p className="text-sm text-[#d4af6a]">{rule.exceptionType}</p>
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
            <table className="w-full text-left text-sm">
              <thead className="text-[#8aa0a8]">
                <tr>
                  <th className="py-2">Time</th>
                  <th>Type</th>
                  <th>Entity</th>
                  <th>Decision</th>
                  <th>Rule</th>
                </tr>
              </thead>
              <tbody>
                {decisions.map((decision) => (
                  <tr key={decision.id} className="border-t border-white/10">
                    <td className="studio-mono py-2">{new Date(decision.timestamp).toLocaleString()}</td>
                    <td>{decision.exceptionType}</td>
                    <td>{decision.entityId}</td>
                    <td>{decision.patrickDecision}</td>
                    <td>{decision.promotedToRule ? decision.ruleText : "—"}</td>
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

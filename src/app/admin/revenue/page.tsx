import { pricing, REVENUE_GOAL, SEAT_CAPS } from "@/config/pricing";
import { requireStudioPage } from "@/lib/admin-auth";
import { scarcityGrid } from "@/lib/scarcity";
import { listVendors, revenueSummary } from "@/lib/store";

export default async function RevenuePage() {
  if (!(await requireStudioPage())) {
    return null;
  }
  const summary = await revenueSummary();
  const seats = scarcityGrid(await listVendors());
  const progress = Math.min(100, Math.round((summary.mrr / REVENUE_GOAL.monthly) * 100));
  const modelAccounts = `${REVENUE_GOAL.accountTargetMin}–${REVENUE_GOAL.accountTargetMax}`;

  return (
    <div className="space-y-6">
      <section className="grid gap-3 md:grid-cols-4">
        <div className="studio-panel p-4">
          <p className="studio-kicker">Current MRR</p>
          <p className="studio-mono mt-2 text-3xl">${summary.mrr.toLocaleString()}</p>
        </div>
        <div className="studio-panel p-4">
          <p className="studio-kicker">Goal</p>
          <p className="mt-2 text-3xl">${REVENUE_GOAL.monthly.toLocaleString()}/mo</p>
        </div>
        <div className="studio-panel p-4">
          <p className="studio-kicker">Paying accounts</p>
          <p className="mt-2 text-3xl">{summary.payingAccounts} / {modelAccounts}</p>
        </div>
        <div className="studio-panel p-4">
          <p className="studio-kicker">$4,000 every 2 weeks</p>
          <p className="mt-2 text-3xl">${REVENUE_GOAL.biweekly.toLocaleString()}</p>
        </div>
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Pacing</p>
        <div className="mt-3 h-3 rounded-full bg-[#12181b]">
          <div className="h-3 rounded-full bg-[#0E5664]" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-3 text-sm text-[#9bb0b6]">
          The model is {modelAccounts} recurring accounts: Category Anchors, Preferred Vendors, and one Newsletter Presenting Sponsor.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="studio-panel p-5">
          <h2 className="font-serif text-2xl">Stream prices</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li>Preferred Vendor · {pricing.preferred.priceLabel} · founding {pricing.preferred.foundingMonthly}/mo</li>
            <li>Category Anchor · {pricing.anchor.priceLabel} · founding {pricing.anchor.foundingMonthly}/mo</li>
            <li>Newsletter Presenting Sponsor · {pricing.newsletterSponsor.priceLabel}</li>
            <li>Caps · {SEAT_CAPS.preferredPerTrade} Preferred and {SEAT_CAPS.anchorPerTrade} Anchor per trade</li>
          </ul>
        </div>
        <div className="studio-panel p-5">
          <h2 className="font-serif text-2xl">30-day first-dollar checklist</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm">
            <li>Clear data and reputation exceptions before any Preferred pitch.</li>
            <li>Send founding outreach to the five pitch-ready vendors.</li>
            <li>Close the first Preferred or Anchor seat.</li>
            <li>Preview the monthly ROI receipt before the first renewal.</li>
            <li>Hold the newsletter sponsor slot until Issue 9 is sourced.</li>
          </ol>
        </div>
      </section>

      <section className="studio-panel p-5">
        <h2 className="font-serif text-2xl">Seat scarcity</h2>
        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {seats.map((row) => (
            <div key={row.category} className="rounded-lg border border-white/10 px-3 py-2 text-sm">
              {row.label}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

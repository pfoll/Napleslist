import { requireStudioPage } from "@/lib/admin-auth";
import { readLatestReferralSnapshot } from "@/lib/referral-store";
import { referralCountLabel } from "@/lib/referral-labels";
import { REFERRAL_COUNT_KEYS } from "@/lib/referral-snapshot";
import { vendorShareListingUrl } from "@/lib/referral-tracking";
import { listVendors } from "@/lib/store";

export default async function VendorValueReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ vendorId: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  if (!(await requireStudioPage())) return null;
  const { vendorId } = await params;
  const { month = "" } = await searchParams;
  const vendors = await listVendors().catch(() => []);
  const vendor = vendors.find((item) => item.id === vendorId);
  let latest: Awaited<ReturnType<typeof readLatestReferralSnapshot>> = null;
  try {
    latest = await readLatestReferralSnapshot();
  } catch {
    latest = null;
  }
  const row = latest?.snapshot.vendors.find((item) => item.vendorId === vendorId);
  const days = (row?.daily ?? []).filter((day) => !month || day.date.startsWith(month));

  return (
    <article className="referral-report space-y-6 bg-white p-8 text-[var(--ink)]">
      <style>{`
        @media print {
          header, nav, .studio-chrome { display: none !important; }
          .referral-report { padding: 0; }
        }
      `}</style>
      <p className="eyebrow">Vendor Value Report</p>
      <h1 className="font-serif text-4xl">{vendor?.displayName ?? vendorId}</h1>
      <p>Month {month || "latest snapshot"}</p>
      {!latest ? (
        <p>No referral snapshot has been pushed yet.</p>
      ) : (
        <>
          <p>As of {latest.snapshot.asOf}</p>
          <ul className="space-y-1">
            {REFERRAL_COUNT_KEYS.map((key) => (
              <li key={key}>
                {referralCountLabel(key)}: {row?.counts[key] ?? 0}
              </li>
            ))}
          </ul>
          <h2 className="font-serif text-2xl">Day series</h2>
          <ul className="space-y-1 text-sm">
            {days.map((day) => (
              <li key={day.date}>
                {day.date}: Profile views {day.profile_view}, Calls {day.call_click}, Website visits {day.website_click}, Quote requests {day.quote_request}, Texts {day.sms_click}, Newsletter clicks {day.newsletter_click}
              </li>
            ))}
          </ul>
          {vendor ? <p>Share link: {vendorShareListingUrl(vendor.slug)}</p> : null}
          <p>Questions: hello@napleslist.com</p>
        </>
      )}
    </article>
  );
}

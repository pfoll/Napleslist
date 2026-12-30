import Link from "next/link";
import { requireStudioPage } from "@/lib/admin-auth";
import { readLatestReferralSnapshot } from "@/lib/referral-store";
import { referralCountLabel } from "@/lib/referral-labels";
import {
  snapshotIsStale,
  REFERRAL_COUNT_KEYS,
  referralAdminVendorRows,
} from "@/lib/referral-snapshot";
import { vendorShareListingUrl } from "@/lib/referral-tracking";
import { listApplications, listVendors } from "@/lib/store";
import { listHoaPartners } from "@/data/hoa-partners";

export default async function AdminReferralsPage() {
  if (!(await requireStudioPage())) return null;

  let latest: Awaited<ReturnType<typeof readLatestReferralSnapshot>> = null;
  let storageError = false;
  try {
    latest = await readLatestReferralSnapshot();
  } catch {
    storageError = true;
  }
  const vendors = await listVendors().catch(() => []);
  const applications = await listApplications().catch(() => []);
  const partnerRows = listHoaPartners().map((partner) => {
    const attributed = applications.filter(
      (application) => application.partnerRef === partner.code,
    );
    return {
      ...partner,
      quotes: attributed.filter((row) => row.kind === "quote-request").length,
      claims: attributed.filter((row) => row.kind === "claim-listing").length,
      applications: attributed.filter((row) => row.kind === "vendor-application").length,
      total: attributed.length,
    };
  });
  const unknownPartnerRefs = [
    ...new Set(
      applications
        .map((application) => application.partnerRef)
        .filter((code): code is string => Boolean(code))
        .filter((code) => !partnerRows.some((partner) => partner.code === code)),
    ),
  ];
  const vendorRows = referralAdminVendorRows(
    vendors.map((vendor) => ({
      id: vendor.id,
      slug: vendor.slug,
      displayName: vendor.displayName,
    })),
    latest?.snapshot.vendors,
  );

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">Referral proof</p>
        <h1 className="mt-2 font-serif text-4xl">Referrals</h1>
        <p className="mt-3 max-w-3xl text-[var(--muted)]">
          Studio reads the latest pushed snapshot. A real visitor is a PostHog event where internal is not true and the user agent is not a known bot.
        </p>
      </div>

      {storageError ? (
        <p className="card p-6">Referral storage is unavailable.</p>
      ) : !latest ? (
        <p className="card p-6">No referral snapshot has been pushed yet.</p>
      ) : (
        <>
          <section className="card p-6">
            <p>As of {latest.snapshot.asOf}</p>
            {snapshotIsStale(latest.snapshot.asOf) ? (
              <p className="mt-2 font-semibold text-[var(--coral)]">Stale. This snapshot is older than 36 hours.</p>
            ) : null}
            <p className="mt-2 text-sm text-[var(--muted)]">
              Window {latest.snapshot.window.start} to {latest.snapshot.window.end}
            </p>
          </section>

          <section className="card overflow-x-auto p-6">
            <h2 className="font-serif text-3xl">Site funnel</h2>
            <ul className="mt-4 space-y-2">
              {latest.snapshot.site.funnel.map((step) => (
                <li key={step.step}>
                  {step.step}: {step.count}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-[var(--muted)]">
              Pageviews {latest.snapshot.site.pageviews}. Visitors {latest.snapshot.site.visitors}.
            </p>
          </section>
        </>
      )}

      <section className="card overflow-x-auto p-6">
        <h2 className="font-serif text-3xl">Partner ref breakdown</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Counts quote, claim, and application submissions that carried a partnerRef from a community partner page.
        </p>
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr>
              <th className="py-2">Partner</th>
              <th className="py-2">Code</th>
              <th className="py-2">Status</th>
              <th className="py-2">Quotes</th>
              <th className="py-2">Claims</th>
              <th className="py-2">Applications</th>
              <th className="py-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {partnerRows.map((partner) => (
              <tr key={partner.slug} className="border-t border-[var(--border)]">
                <td className="py-2">{partner.name}</td>
                <td className="py-2">{partner.code}</td>
                <td className="py-2">{partner.status}</td>
                <td className="py-2">{partner.quotes}</td>
                <td className="py-2">{partner.claims}</td>
                <td className="py-2">{partner.applications}</td>
                <td className="py-2">{partner.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {unknownPartnerRefs.length ? (
          <p className="mt-3 text-sm text-[var(--muted)]">
            Unlisted partner refs in submissions: {unknownPartnerRefs.join(", ")}
          </p>
        ) : null}
      </section>

      <section className="card overflow-x-auto p-6">
        <h2 className="font-serif text-3xl">Vendors</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Every Studio vendor is listed. Missing snapshot rows show 0.
        </p>
        <table className="mt-4 w-full text-left text-sm">
          <thead>
            <tr>
              <th className="py-2">Vendor</th>
              {REFERRAL_COUNT_KEYS.map((key) => (
                <th key={key} className="py-2">{referralCountLabel(key)}</th>
              ))}
              <th className="py-2">Report</th>
            </tr>
          </thead>
          <tbody>
            {vendorRows.map((vendor) => (
              <tr key={vendor.vendorId} className="border-t border-[var(--border)]">
                <td className="py-2">{vendor.displayName}</td>
                {REFERRAL_COUNT_KEYS.map((key) => (
                  <td key={key} className="py-2">{vendor.counts[key]}</td>
                ))}
                <td className="py-2">
                  <Link href={`/admin/referrals/report/${vendor.vendorId}?month=${(latest?.etDate ?? "").slice(0, 7)}`}>
                    Monthly report
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {vendorRows.some((vendor) => vendor.daily.length > 0) ? (
          <div className="mt-6">
            <h3 className="font-serif text-2xl">Day series</h3>
            <ul className="mt-3 space-y-1 text-sm">
              {vendorRows.flatMap((vendor) =>
                vendor.daily.map((day) => (
                  <li key={`${vendor.vendorId}-${day.date}`}>
                    {vendor.slug} {day.date}: Profile views {day.profile_view}, Calls {day.call_click}, Website visits {day.website_click}, Quote requests {day.quote_request}, Texts {day.sms_click}, Newsletter clicks {day.newsletter_click}
                  </li>
                )),
              )}
            </ul>
          </div>
        ) : null}
      </section>

      {latest ? (
        <>
          <section className="card overflow-x-auto p-6">
            <h2 className="font-serif text-3xl">Categories</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="py-2">Category</th>
                  {REFERRAL_COUNT_KEYS.map((key) => (
                    <th key={key} className="py-2">{referralCountLabel(key)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {latest.snapshot.categories.map((row) => (
                  <tr key={row.category} className="border-t border-[var(--border)]">
                    <td className="py-2">{row.category}</td>
                    {REFERRAL_COUNT_KEYS.map((key) => (
                      <td key={key} className="py-2">{row.counts[key]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="card p-6">
            <h2 className="font-serif text-3xl">Top pages and sources</h2>
            <ul className="mt-4 space-y-1 text-sm">
              {latest.snapshot.site.topPages.map((row) => (
                <li key={row.path}>{row.path}: {row.views}</li>
              ))}
            </ul>
            <ul className="mt-4 space-y-1 text-sm">
              {latest.snapshot.site.topSources.map((row) => (
                <li key={`${row.source}-${row.medium}`}>{row.source} / {row.medium}: {row.visits}</li>
              ))}
            </ul>
          </section>

          <section className="card p-6">
            <h2 className="font-serif text-3xl">Search Console</h2>
            <p className="mt-3 text-sm">
              Clicks {latest.snapshot.gsc.clicks ?? "unavailable"}. Impressions {latest.snapshot.gsc.impressions ?? "unavailable"}.
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {latest.snapshot.gsc.topQueries.map((row) => (
                <li key={row.query}>{row.query}: {row.clicks} clicks, {row.impressions} impressions</li>
              ))}
            </ul>
          </section>
        </>
      ) : null}

      <section className="card p-6">
        <h2 className="font-serif text-3xl">Vendor share kit</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Listing links carry utm_source=napleslist, utm_medium=share, and the vendor slug as utm_campaign.
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {vendors.map((vendor) => (
            <li key={vendor.id}>
              {vendor.displayName}: {vendorShareListingUrl(vendor.slug)}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

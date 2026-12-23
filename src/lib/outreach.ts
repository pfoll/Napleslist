import type { Vendor } from "@/lib/types";

export function profileUrl(vendor: Vendor): string {
  return `https://napleslist.com/services/${vendor.slug}`;
}

export function foundingEmail(vendor: Vendor): string {
  return `Subject: A quieter way for ${vendor.displayName} to reach Naples homeowners

${vendor.displayName} —

Naples List is the locals' guide for homeowners who do not shop on price. We do not auction leads, and we do not run a race to the bottom.

Your public profile is already live:
${profileUrl(vendor)}

We are opening a small number of founding seats in ${vendor.category}: one Exclusive Category Anchor, and no more than three Preferred Vendors. Founding Preferred is $99/mo, locked for 12 months.

If you want the seat, reply and we will send the Roman laurel badge kit and the first month's placement.

Patrick
Naples List`;
}

export function foundingSms(vendor: Vendor): string {
  return `Patrick with Naples List. ${vendor.displayName} is already on the ${vendor.category} list: ${profileUrl(vendor)}. Founding Preferred is $99/mo, capped at 3 per trade. Want me to hold a seat for 24 hours?`;
}

export function foundingPhoneScript(vendor: Vendor): string {
  return `Hi, this is Patrick with Naples List. We keep a short, curated list for Naples homeowners who do not shop on price — no lead auctions. ${vendor.displayName} is already on the ${vendor.category} page at napleslist.com/services/${vendor.slug}. We have a limited founding Preferred seat at $99 a month, and one Anchor seat for the trade. I can send the badge and the live profile if you want to look before deciding.`;
}

export function roiReceipt(vendor: Vendor, metrics: {
  profileViews: number;
  callClicks: number;
  quoteClicks: number;
  newsletterImpressions: number;
  nextSpotlightDate: string;
}): string {
  return `${vendor.displayName} — Naples List monthly receipt

Profile views: ${metrics.profileViews}
Direct call / quote clicks: ${metrics.callClicks + metrics.quoteClicks}
Newsletter impressions: ${metrics.newsletterImpressions}
Next spotlight date: ${metrics.nextSpotlightDate}

Live profile: ${profileUrl(vendor)}`;
}

export function embedHtml(vendor: Vendor): string {
  return `<a href="${profileUrl(vendor)}" target="_blank" rel="noopener noreferrer">
  <img src="https://napleslist.com/badges/preferred-vendor-badge-light.jpg" alt="${vendor.displayName} is a Naples List Preferred Vendor" width="180" height="180" />
</a>`;
}

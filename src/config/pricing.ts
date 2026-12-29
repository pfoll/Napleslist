export const REVENUE_GOAL = {
  biweekly: 4000,
  monthly: 8667,
  accountTargetMin: 33,
  accountTargetMax: 38,
} as const;

export const SEAT_CAPS = {
  preferredPerTrade: 3,
  anchorPerTrade: 1,
  newsletterSponsorPerMonth: 1,
} as const;

export const pricing = {
  basic: {
    id: "basic",
    name: "Unclaimed / Basic Listing",
    priceLabel: "Free",
    monthly: 0,
    summary:
      "A free vetted directory listing with public information and a subtle Claim this business link.",
    includes: [
      "Public directory listing",
      "Trade category placement",
      "Claim this business link",
    ],
  },
  preferred: {
    id: "preferred",
    name: "Preferred Vendor",
    scarcity: "Capped at 3 per trade",
    monthly: 149,
    foundingMonthly: 99,
    foundingAnnual: 999,
    foundingLockMonths: 12,
    priceLabel: "$149/mo",
    foundingLabel: "$99/mo Founding Rate, locked 12 months, or $999/yr upfront",
    summary:
      "Transparent 2027 Preferred Vendor seal, embeddable trust seal, priority placement, and a direct Call / Quote CTA.",
    includes: [
      "Naples List Preferred Vendor 2027 seal",
      "Embeddable HTML/SVG trust seal linking to napleslist.com",
      "Priority placement above basic listings",
      "Direct Call and Request a Quote CTAs",
      "Hosted Naples List profile with homeowner calls and quote requests",
      "2027 digital seal for website, email signatures, proposals, and social profiles",
      "Featured spotlight in the Wednesday Naples Newsletter",
    ],
  },
  anchor: {
    id: "anchor",
    name: "Exclusive Category Anchor",
    scarcity: "1 per trade only",
    monthly: 399,
    foundingMonthly: 349,
    foundingLockMonths: 12,
    priceLabel: "$399/mo",
    foundingLabel: "$349/mo Founding Rate, locked 12 months",
    summary:
      "Pinned #1 hero card at the top of that trade, Naples List Founding Vendor 2027 seal, rotating Wednesday spotlight, and exclusive quote routing.",
    includes: [
      "Pinned #1 hero card for the trade",
      "Naples List Founding Vendor 2027 seal",
      "Rotating Wednesday newsletter spotlight",
      "Exclusive direct quote routing",
    ],
  },
  newsletterSponsor: {
    id: "newsletter-sponsor",
    name: "Newsletter Presenting Sponsor",
    scarcity: "1 slot per month",
    monthlyMin: 750,
    monthlyMax: 1200,
    priceLabel: "$750–$1,200/mo",
    foundingLabel: "Quarterly lock-in",
    summary:
      "One presenting sponsor each month across the Wednesday newsletter, designed for a luxury realtor, wealth advisor, medspa, or private club.",
    includes: [
      "One presenting sponsor slot per month",
      "Editorial card, never a banner ad",
      "Quarterly lock-in",
    ],
  },
} as const;

export type PricingTierId = keyof typeof pricing;

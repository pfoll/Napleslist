import type { DealKind, ListingTier, StripePlanInterval } from "@/lib/types";

export type StripePricePlan = {
  planName: string;
  listingTier: ListingTier | null;
  dealKind: DealKind;
  monthlyAmount: number;
  interval: StripePlanInterval;
  countsTowardMrr: boolean;
};

/** Live price IDs → plan metadata. */
export const LIVE_STRIPE_PRICE_MAP: Record<string, StripePricePlan> = {
  price_1UqF8KHCfV0YLnflsvLjbj7u: {
    planName: "Founding Preferred",
    listingTier: "preferred",
    dealKind: "preferred",
    monthlyAmount: 99,
    interval: "month",
    countsTowardMrr: true,
  },
  price_1UqF8MHCfV0YLnflYAKTpr6p: {
    planName: "Founding Preferred annual",
    listingTier: "preferred",
    dealKind: "founding-annual",
    monthlyAmount: 83.25,
    interval: "year",
    countsTowardMrr: true,
  },
  price_1UqF8OHCfV0YLnfl67xV3MUf: {
    planName: "Preferred",
    listingTier: "preferred",
    dealKind: "preferred",
    monthlyAmount: 149,
    interval: "month",
    countsTowardMrr: true,
  },
  price_1UqF8PHCfV0YLnflDY2k7PM4: {
    planName: "Founding Anchor",
    listingTier: "anchor",
    dealKind: "anchor",
    monthlyAmount: 349,
    interval: "month",
    countsTowardMrr: true,
  },
  price_1UqF8RHCfV0YLnflmqfqDb0w: {
    planName: "Anchor",
    listingTier: "anchor",
    dealKind: "anchor",
    monthlyAmount: 399,
    interval: "month",
    countsTowardMrr: true,
  },
  price_1UqF8THCfV0YLnflt4anRlJn: {
    planName: "Newsletter Sponsor",
    listingTier: null,
    dealKind: "sponsor",
    monthlyAmount: 750,
    interval: "month",
    countsTowardMrr: true,
  },
};

/** Optional test-mode overrides via env STRIPE_TEST_PRICE_MAP_JSON. */
export function resolvePricePlan(
  priceId: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): StripePricePlan | null {
  if (!priceId) return null;
  const live = LIVE_STRIPE_PRICE_MAP[priceId];
  if (live) return live;
  const raw = env.STRIPE_TEST_PRICE_MAP_JSON?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, StripePricePlan>;
      if (parsed[priceId]) return parsed[priceId];
    } catch {
      // ignore bad env
    }
  }
  return null;
}

export function monthlyFromUnitAmountCents(
  unitAmountCents: number,
  interval: StripePlanInterval | null,
  intervalCount = 1,
  quantity = 1,
): number {
  const dollars = (unitAmountCents * quantity) / 100;
  const perInterval = dollars / Math.max(1, intervalCount);
  if (interval === "year") return Math.round((perInterval / 12) * 100) / 100;
  return Math.round(perInterval * 100) / 100;
}

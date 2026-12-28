import {
  demandRadarFactor,
  marketSignalDetail,
  matchDemandCategory,
  maxCommercialValue,
  type DemandRadarSignal,
  type MarketSignalContext,
} from "@/lib/demand-radar";
import type {
  ExceptionItem,
  FactorContribution,
  PriorityBreakdown,
  ReasonCode,
  ScoringWeights,
  TriageBucket,
} from "@/lib/types";

export const DEFAULT_WEIGHTS: ScoringWeights = {
  revenue: 26,
  trust: 16,
  sla: 16,
  conversion: 12,
  scarcity: 8,
  effort: 4,
  demandRadar: 18,
};

export const FACTOR_LABELS: Record<keyof ScoringWeights, string> = {
  revenue: "Revenue & Cashflow Impact",
  trust: "Brand Trust & Compliance Risk",
  sla: "Time Decay / SLA Urgency",
  conversion: "Conversion / Resolution Probability",
  scarcity: "Category Scarcity & Strategic Leverage",
  effort: "Effort / Friction Efficiency",
  demandRadar: "Demand Radar Market Signal",
};

export const REASON_MULTIPLIERS: Record<ReasonCode, number> = {
  REV_ANCHOR_READY: 1.08,
  REV_FOUNDING_BATCH: 1.04,
  REV_CHURN_RISK: 1.06,
  TRUST_INACTIVE_ENTITY: 1.1,
  TRUST_LOW_RATING: 1.05,
  DATA_PHONE_MISMATCH: 1.03,
  DATA_DOMAIN_PARKED: 1.02,
  DATA_POSSIBLE_DUPE: 0.98,
  SLA_NEWSLETTER_LOCK: 1.12,
  DEMAND_RADAR_PROSPECT: 1.08,
};

export const BUCKET_LABELS: Record<TriageBucket, string> = {
  P0: "P0 — Act Now",
  P1: "P1 — Do This Week",
  P2: "P2 — Batch Later",
  P3: "P3 — Monitor / Auto-Candidate",
};

export function normalizeWeights(weights: Partial<ScoringWeights> | ScoringWeights): ScoringWeights {
  const merged = { ...DEFAULT_WEIGHTS, ...weights };
  const entries = Object.entries(merged) as [keyof ScoringWeights, number][];
  const total = entries.reduce((sum, [, value]) => sum + Math.max(0, value), 0);
  if (total <= 0) return { ...DEFAULT_WEIGHTS };
  const normalized = { ...DEFAULT_WEIGHTS };
  for (const [key, value] of entries) {
    normalized[key] = (Math.max(0, value) / total) * 100;
  }
  return normalized;
}

export function revenueFactor(input: ExceptionItem["scoring"]): number {
  if (input.dealKind === "anchor" || input.mrrAtStake >= 349) return 95;
  if (input.dealKind === "founding-annual" || input.mrrAtStake >= 999) return 92;
  if (input.dealKind === "sponsor" || input.mrrAtStake >= 750) return 90;
  if (input.dealKind === "preferred" || input.mrrAtStake >= 99) return 74;
  if (input.dealKind === "basic" || input.mrrAtStake > 0) return 22;
  return 18;
}

export function trustFactor(input: ExceptionItem["scoring"]): number {
  let score = 20;
  if (input.inactiveEntity) score += 55;
  if (input.wrongContact) score += 40;
  if (input.parkedUrl) score += 35;
  if (input.lowReview) score += 45;
  if (input.preferredListing && (input.inactiveEntity || input.lowReview)) score += 15;
  return clamp(score);
}

export function slaFactor(hoursToDeadline: number | null): number {
  if (hoursToDeadline == null) return 22;
  if (hoursToDeadline <= 0) return 100;
  // Non-linear urgency: steep inside 24h, then a slower decay across two weeks.
  const urgency = 100 * Math.exp(-hoursToDeadline / 36);
  const floor = hoursToDeadline <= 24 ? 82 : hoursToDeadline <= 72 ? 64 : hoursToDeadline <= 336 ? 48 : 28;
  return clamp(Math.max(urgency, floor * Math.exp(-Math.max(0, hoursToDeadline - 24) / 240)));
}

export function conversionFactor(input: ExceptionItem["scoring"]): number {
  if (input.unverified) return 32;
  let score = 40;
  if (input.ownerOperated) score += 25;
  if (input.liveProfile) score += 25;
  if (!input.lowReview && !input.inactiveEntity) score += 10;
  return clamp(score);
}

export function scarcityFactor(input: ExceptionItem["scoring"]): number {
  let score = 20;
  if (input.anchorsOpen >= 1) score += 40;
  if (input.lastPreferredSeat) score += 30;
  else if (input.preferredOpen >= 2) score += 20;
  else if (input.preferredOpen === 1) score += 25;
  return clamp(score);
}

export function effortFactor(effortMinutes: number): number {
  if (effortMinutes <= 2) return 96;
  if (effortMinutes <= 5) return 88;
  if (effortMinutes <= 15) return 74;
  if (effortMinutes <= 60) return 52;
  if (effortMinutes <= 240) return 34;
  return 18;
}

export function bucketFor(score: number, ruleReady: boolean, floorApplied: number | null): TriageBucket {
  if (floorApplied != null && score >= 80) return "P0";
  if (ruleReady && score < 80) return "P3";
  if (score >= 80) return "P0";
  if (score >= 60) return "P1";
  if (score >= 35) return "P2";
  return "P3";
}

export function resolveMarketSignal(
  exception: ExceptionItem,
  context?: MarketSignalContext | null,
): DemandRadarSignal | null {
  if (!context?.signals.length) return null;
  const scoring = exception.scoring ?? {
    demandCategory: null,
    vendorCategory: null,
    vendorServices: [],
  };
  const demandCategory =
    scoring.demandCategory ||
    matchDemandCategory(
      scoring.vendorCategory,
      scoring.vendorServices ?? [],
      context.signals,
    );
  if (!demandCategory) return null;
  return context.signals.find((signal) => signal.category === demandCategory) ?? null;
}

function scoringOf(exception: ExceptionItem): ExceptionItem["scoring"] {
  return (
    exception.scoring ?? {
      mrrAtStake: 0,
      dealKind: "none",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: false,
      hoursToDeadline: null,
      ownerOperated: false,
      liveProfile: false,
      unverified: true,
      anchorsOpen: 0,
      preferredOpen: 0,
      lastPreferredSeat: false,
      effortMinutes: 15,
      listingTier: "basic",
    }
  );
}

export function scoreException(
  exception: ExceptionItem,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
  ruleReady = false,
  market?: MarketSignalContext | null,
): PriorityBreakdown {
  const normalized = normalizeWeights(weights);
  const scoring = scoringOf(exception);
  const signal = resolveMarketSignal(exception, market);
  const raw = {
    revenue: revenueFactor(scoring),
    trust: trustFactor(scoring),
    sla: slaFactor(scoring.hoursToDeadline),
    conversion: conversionFactor(scoring),
    scarcity: scarcityFactor(scoring),
    effort: effortFactor(scoring.effortMinutes),
    demandRadar: demandRadarFactor(signal, market?.maxCommercialValue ?? maxCommercialValue(market?.signals ?? [])),
  };

  const factors: FactorContribution[] = (Object.keys(FACTOR_LABELS) as (keyof ScoringWeights)[]).map(
    (key) => ({
      key,
      label: FACTOR_LABELS[key],
      raw: round(raw[key]),
      weight: round(normalized[key]),
      points: round((raw[key] * normalized[key]) / 100),
      detail: key === "demandRadar" ? marketSignalDetail(signal) : undefined,
    }),
  );

  const weightedScore = round(factors.reduce((sum, factor) => sum + factor.points, 0));
  const multiplier = REASON_MULTIPLIERS[exception.reasonCode];
  const multipliedScore = round(clamp(weightedScore * multiplier));

  let score = multipliedScore;
  let floorApplied: number | null = null;
  let floorReason: string | null = null;

  if (
    exception.reasonCode === "SLA_NEWSLETTER_LOCK" &&
    scoring.hoursToDeadline != null &&
    scoring.hoursToDeadline <= 12
  ) {
    floorApplied = 85;
    floorReason = "SLA_NEWSLETTER_LOCK within 12 hours floors at 85";
  }

  if (
    exception.reasonCode === "TRUST_INACTIVE_ENTITY" &&
    (scoring.preferredListing || scoring.listingTier !== "basic")
  ) {
    floorApplied = Math.max(floorApplied ?? 0, 85);
    floorReason = "TRUST_INACTIVE_ENTITY on a Preferred listing floors at 85";
  }

  if (
    String(exception.entityId ?? "").startsWith("stripe-") &&
    scoring.mrrAtStake >= 99
  ) {
    floorApplied = Math.max(floorApplied ?? 0, 85);
    floorReason = "Paid Stripe enrollment awaiting a published listing floors at 85";
  }

  if (exception.reasonCode === "DEMAND_RADAR_PROSPECT") {
    floorApplied = Math.max(floorApplied ?? 0, 80);
    floorReason = "Demand Radar prospect outreach floors at 80";
  }

  if (floorApplied != null) {
    score = Math.max(score, floorApplied);
  }

  score = round(clamp(score));

  return {
    score,
    bucket: bucketFor(score, ruleReady, floorApplied),
    reasonCode: exception.reasonCode,
    multiplier,
    floorApplied,
    floorReason,
    factors,
    weightedScore,
    multipliedScore,
  };
}

export function rankExceptions(
  exceptions: ExceptionItem[],
  weights: ScoringWeights = DEFAULT_WEIGHTS,
  ruleReadyByType: Partial<Record<ExceptionItem["type"], boolean>> = {},
  market?: MarketSignalContext | null,
) {
  return exceptions
    .map((exception) => ({
      exception,
      priority: scoreException(exception, weights, Boolean(ruleReadyByType[exception.type]), market),
    }))
    .sort((a, b) => b.priority.score - a.priority.score || String(a.exception.title ?? "").localeCompare(String(b.exception.title ?? "")));
}

export function attachVendorMarketContext(
  exception: ExceptionItem,
  vendor?: { category?: string | null; services?: string[]; demandCategory?: string | null } | null,
): ExceptionItem {
  if (!vendor) return exception;
  return {
    ...exception,
    scoring: {
      ...scoringOf(exception),
      vendorCategory: vendor.category ?? scoringOf(exception).vendorCategory ?? null,
      vendorServices: vendor.services ?? scoringOf(exception).vendorServices ?? [],
      demandCategory: vendor.demandCategory ?? scoringOf(exception).demandCategory ?? null,
    },
  };
}

function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

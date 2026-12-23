export const TRADE_CATEGORIES = [
  "HVAC",
  "Painting",
  "Pool",
  "Pavers",
  "Stone & Countertops",
  "Outdoor Lighting",
  "Cleaning",
  "Handyman",
  "Remodeling",
  "Tree Services",
  "Electrical",
] as const;

export type TradeCategory = (typeof TRADE_CATEGORIES)[number];

export type ListingTier = "basic" | "preferred" | "anchor";

export type PipelineStage =
  | "spotted"
  | "researched"
  | "outreach-sent"
  | "founding-pitch"
  | "active-preferred"
  | "renewal-due";

export type Vendor = {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  category: TradeCategory;
  services: string[];
  website: string | null;
  phone: string | null;
  phoneHref: string | null;
  email: string | null;
  address: string | null;
  serviceArea: string | null;
  hours: string | null;
  founded: string | null;
  license: string | null;
  blurb: string;
  listingTier: ListingTier;
  preferred: boolean;
  claimed: boolean;
  pipelineStage: PipelineStage;
  mrr: number;
  verifiedLicense: boolean;
};

export type DirectoryCategory =
  | "eat-drink"
  | "play"
  | "stay"
  | "live"
  | "shop"
  | "events";

export type DirectoryPick = {
  name: string;
  neighborhood: string;
  blurb: string;
  meta: string;
  website?: string;
};

export type NewsletterIssue = {
  number: number;
  slug: string;
  dateLabel: string;
  intro: string;
  filename: string;
};

export type ApplicationKind = "vendor-application" | "quote-request" | "claim-listing";

export type Application = {
  id: string;
  kind: ApplicationKind;
  name: string;
  email: string;
  phone?: string;
  businessName?: string;
  vendorSlug?: string;
  category?: string;
  message: string;
  createdAt: string;
};

export type Subscriber = {
  id: string;
  email: string;
  createdAt: string;
};

export type ExceptionType =
  | "data-license"
  | "founding-pitch"
  | "reputation"
  | "editorial"
  | "renewal";

export type ExceptionStatus = "open" | "approved" | "modified" | "deferred" | "rejected";

export type TriageDecision = "approve" | "modify" | "defer" | "reject";

export type EvidenceLink = {
  label: string;
  href: string;
};

export type ReasonCode =
  | "REV_ANCHOR_READY"
  | "REV_FOUNDING_BATCH"
  | "REV_CHURN_RISK"
  | "TRUST_INACTIVE_ENTITY"
  | "TRUST_LOW_RATING"
  | "DATA_PHONE_MISMATCH"
  | "DATA_DOMAIN_PARKED"
  | "DATA_POSSIBLE_DUPE"
  | "SLA_NEWSLETTER_LOCK";

export type DealKind = "anchor" | "preferred" | "founding-annual" | "sponsor" | "basic" | "none";

export type ExceptionScoringInput = {
  mrrAtStake: number;
  dealKind: DealKind;
  inactiveEntity: boolean;
  wrongContact: boolean;
  parkedUrl: boolean;
  lowReview: boolean;
  preferredListing: boolean;
  hoursToDeadline: number | null;
  ownerOperated: boolean;
  liveProfile: boolean;
  unverified: boolean;
  anchorsOpen: number;
  preferredOpen: number;
  lastPreferredSeat: boolean;
  effortMinutes: number;
  listingTier: ListingTier;
};

export type ExceptionItem = {
  id: string;
  type: ExceptionType;
  entityId: string;
  entityLabel: string;
  title: string;
  why: string;
  confidence: number;
  evidence: EvidenceLink[];
  impact: string;
  revenueImpact: number;
  recommendation: string;
  status: ExceptionStatus;
  reasonCode: ReasonCode;
  scoring: ExceptionScoringInput;
};

export type ScoringWeights = {
  revenue: number;
  trust: number;
  sla: number;
  conversion: number;
  scarcity: number;
  effort: number;
};

export type TriageBucket = "P0" | "P1" | "P2" | "P3";

export type FactorContribution = {
  key: keyof ScoringWeights;
  label: string;
  raw: number;
  weight: number;
  points: number;
};

export type PriorityBreakdown = {
  score: number;
  bucket: TriageBucket;
  reasonCode: ReasonCode;
  multiplier: number;
  floorApplied: number | null;
  floorReason: string | null;
  factors: FactorContribution[];
  weightedScore: number;
  multipliedScore: number;
};

export type DecisionRecord = {
  id: string;
  timestamp: string;
  exceptionId: string;
  exceptionType: ExceptionType;
  entityId: string;
  aiRecommendation: string;
  patrickDecision: TriageDecision;
  reason: string;
  promotedToRule: boolean;
  ruleText?: string;
};

export type StandingRule = {
  id: string;
  exceptionType: ExceptionType;
  rule: string;
  createdAt: string;
  sourceDecisionId: string;
  consistentDecisions: number;
};

export type VendorMetrics = {
  vendorId: string;
  profileViews: number;
  callClicks: number;
  quoteClicks: number;
  newsletterImpressions: number;
  nextSpotlightDate: string;
};

export type AutonomyReadiness = {
  exceptionType: ExceptionType;
  consistentDecisions: number;
  threshold: number;
  ready: boolean;
  label: string;
};

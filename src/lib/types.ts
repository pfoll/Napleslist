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
  "Roofing",
] as const;

export type TradeCategory = (typeof TRADE_CATEGORIES)[number];

/** Original directory trades plus any Demand Radar / Studio category string. */
export type VendorCategory = TradeCategory | (string & {});

export const WATER_DAMAGE_CATEGORY = "Water Damage Restoration";
export const PLUMBING_CATEGORY = "Plumbing";
export const ROOFING_CATEGORY = "Roofing";
export const PEST_CONTROL_CATEGORY = "Pest Control";
export const HOME_WATCH_CATEGORY = "Home Watch";

export const FEATURED_VENDOR_CATEGORIES = [
  ...TRADE_CATEGORIES,
  "Lawn & Landscaping",
  WATER_DAMAGE_CATEGORY,
] as const;

export const PUBLIC_GUIDE_CATEGORIES = [
  "Air Duct & Dryer Vent Cleaning",
  "Mobile Detailing & Ceramic Coating",
  "Mold Inspection & Remediation",
  "Hurricane Shutters",
  "Impact Windows & Doors",
  WATER_DAMAGE_CATEGORY,
  PLUMBING_CATEGORY,
  ROOFING_CATEGORY,
  PEST_CONTROL_CATEGORY,
  HOME_WATCH_CATEGORY,
] as const;

export type ListingTier = "basic" | "preferred" | "anchor";

export type BillingStatus = "active" | "past_due" | "canceled";

export type StripePlanInterval = "month" | "year";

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
  category: VendorCategory;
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
  /** Studio-only override when Patrick marks a license checked without a parseable FL number. */
  studioLicenseChecked?: boolean;
  /** ISO date (YYYY-MM-DD) when Studio last verified the FL license. */
  licenseVerifiedAt?: string | null;
  /** FDACS or DBPR expiry date (YYYY-MM-DD). Studio flags upcoming expirations. */
  licenseExpiresAt?: string | null;
  /** Studio notes for the license check. */
  licenseCheckNotes?: string | null;
  /** Certificate of insurance carrier name. */
  coiCarrier?: string | null;
  /** COI expiry date (YYYY-MM-DD). */
  coiExpiresAt?: string | null;
  /** ISO date (YYYY-MM-DD) when Studio recorded the COI. */
  coiVerifiedAt?: string | null;
  /** Studio notes for the COI check. */
  coiNotes?: string | null;
  /** True after Studio completes the public review scan. */
  reviewScanDone?: boolean;
  /** ISO date (YYYY-MM-DD) when the review scan was completed. */
  reviewScanAt?: string | null;
  /** Studio notes for the review scan. */
  reviewScanNotes?: string | null;
  /**
   * Founding Partner medallion. Default false. Paid status never sets this.
   * Studio issues it only after the documented license, insurance, and review check.
   */
  sealIssued?: boolean;
  /** ISO date (YYYY-MM-DD) when Studio issued the seal. */
  sealIssuedAt?: string | null;
  /** ISO date (YYYY-MM-DD) when Studio revoked the seal. */
  sealRevokedAt?: string | null;
  /** ISO date (YYYY-MM-DD) of the first paid activation. Renewal reminders use this date. */
  activatedAt?: string | null;
  /**
   * Hard Do-Not-Call / SMS / email suppression. When true, Studio must not
   * open call, SMS, or email channel actions or drafts for this vendor.
   */
  doNotContact?: boolean;
  /**
   * Recorded decision-maker fields only (Florida DBPR qualifier, owner, GM).
   * Never fabricate these in Studio UI.
   */
  decisionMakerName?: string | null;
  decisionMakerTitle?: string | null;
  decisionMakerEmail?: string | null;
  decisionMakerPhone?: string | null;
  demandCategory?: string | null;
  billingStatus?: BillingStatus;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  /** Manual review flags from refunds/disputes; never auto-unclaim. */
  billingReviewFlags?: string[];
  rating?: number | null;
  reviewCount?: number | null;
  updatedAt?: string;
};

export type StripePaymentRecord = {
  id: string;
  kind: "checkout" | "invoice";
  checkoutSessionId: string | null;
  invoiceId: string | null;
  paymentIntentId: string | null;
  chargeId: string | null;
  customerId: string | null;
  customerEmail: string | null;
  businessName: string | null;
  amountCents: number;
  amountRefundedCents: number;
  currency: string;
  status: "paid" | "refunded" | "partially_refunded" | "open_dispute" | "lost_dispute";
  vendorId: string | null;
  updatedAt: string;
};

export type StripeRefundRecord = {
  id: string;
  paymentId: string | null;
  chargeId: string | null;
  paymentIntentId: string | null;
  amountCents: number;
  status: string;
  updatedAt: string;
};

export type StripeDisputeRecord = {
  id: string;
  chargeId: string | null;
  paymentIntentId: string | null;
  amountCents: number;
  status: string;
  reason: string | null;
  evidenceDueBy: string | null;
  updatedAt: string;
};

export type DirectoryCategory =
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

export type NewsletterCheckItem = {
  title: string;
  body: string[];
};

export type NewsletterRadarLink = {
  href: string;
  label: string;
  blurb: string;
};

export type NewsletterIssue = {
  number: number;
  slug: string;
  title: string;
  seoTitle: string;
  dateLabel: string;
  weekdayDateLabel: string;
  isoDate: string;
  intro: string;
  description: string;
  openingTitle: string;
  opening: string[];
  story?: {
    kicker: string;
    title: string;
    intro: string;
    items: NewsletterCheckItem[];
  };
  homeownerCheck: {
    kicker: string;
    title: string;
    intro: string;
    items: NewsletterCheckItem[];
  };
  byTheNumbers: {
    kicker: string;
    title: string;
    stats: Array<{ value: string; label: string }>;
    body: string[];
  };
  localProRadar: {
    kicker: string;
    title: string;
    body: string[];
    links: NewsletterRadarLink[];
  };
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
  /** Optional SMS consent. Unchecked forms store false. */
  smsConsent?: boolean;
  smsConsentForm?: string | null;
  smsConsentAt?: string | null;
  /** HOA / community partner attribution code from ?ref=. */
  partnerRef?: string | null;
  /**
   * Client-generated idempotency key (crypto.randomUUID per form mount).
   * Repeat POSTs with the same id return the original application without
   * re-notifying.
   */
  clientSubmissionId?: string | null;
  /**
   * Durable Grok webhook delivery state. Written pending on create (same CAS
   * as the row insert); flipped to sent after a successful dispatch.
   * Replay retries delivery while state !== "sent", guarded by a short-lived
   * delivery claim so concurrent replays send once. Key expiry/repair alone
   * must not trigger another webhook after state is sent.
   */
  webhookState?: "pending" | "sent" | null;
  webhookSentAt?: string | null;
};

export type Subscriber = {
  id: string;
  email: string;
  name?: string;
  source?: string;
  createdAt: string;
};

export const VENDOR_EVENT_TYPES = [
  "profile_views",
  "call_clicks",
  "website_clicks",
  "quote_requests",
] as const;

export type VendorEventType = (typeof VENDOR_EVENT_TYPES)[number];

export type VendorEventCounters = {
  vendorId: string;
  profile_views: number;
  call_clicks: number;
  website_clicks: number;
  quote_requests: number;
  lastEventAt: string | null;
};

export type ExceptionType =
  | "data-license"
  | "founding-pitch"
  | "reputation"
  | "editorial"
  | "renewal"
  | "billing"
  | "lead-alert";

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
  | "SLA_NEWSLETTER_LOCK"
  | "DEMAND_RADAR_PROSPECT";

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
  demandCategory?: string | null;
  vendorCategory?: string | null;
  vendorServices?: string[];
};

export type AgentStatus =
  | "idle"
  | "dispatched"
  | "working"
  | "ready_for_review"
  | "saving_draft"
  | "completed"
  | "failed";

/** Outreach drawer channels. Legacy `sms_call` is normalized to `sms` at load time. */
export type DeliverableChannel = "email" | "sms" | "call" | "sms_call";

export type DeliverableCheckoutLink = {
  label: string;
  url: string;
};

export type AgentDeliverable = {
  channel: DeliverableChannel;
  to: string;
  subject: string;
  body: string;
  checkoutLinks?: DeliverableCheckoutLink[];
  heyDraftUrl?: string | null;
  heyDraftId?: string | null;
  /** Set when Patrick explicitly saves (Save Edits, Approve SMS, HEY Drafts). */
  operatorSaved?: boolean;
  updatedAt?: string;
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
  agentStatus?: AgentStatus;
  agentDispatchedAt?: string;
  agentSummary?: string;
  deliverable?: AgentDeliverable;
  snoozedUntil?: string | null;
};

export type ScoringWeights = {
  revenue: number;
  trust: number;
  sla: number;
  conversion: number;
  scarcity: number;
  effort: number;
  demandRadar: number;
};

export type TriageBucket = "P0" | "P1" | "P2" | "P3";

export type FactorContribution = {
  key: keyof ScoringWeights;
  label: string;
  raw: number;
  weight: number;
  points: number;
  detail?: string;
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
  agentStatus?: AgentStatus;
  agentDispatchedAt?: string;
  agentSummary?: string;
  deliverable?: AgentDeliverable;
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

export type InteractionChannel =
  | "phone_call"
  | "email"
  | "sms"
  | "in_person"
  | "voicemail";

export type InteractionDirection = "outbound" | "inbound";

export type InteractionOutcome =
  | "interested"
  | "booked_followup"
  | "closed_won"
  | "price_objection"
  | "no_answer"
  | "not_interested";

export type Interaction = {
  id: string;
  vendorId: string;
  vendorName: string;
  category: string;
  channel: InteractionChannel;
  direction: InteractionDirection;
  outcome: InteractionOutcome;
  summary: string;
  lessonLearned: string;
  nextStepDate: string | null;
  createdAt: string;
  /** Snooze hides the follow-up until this calendar date (YYYY-MM-DD). */
  followUpSnoozedUntil?: string | null;
  followUpCompletedAt?: string | null;
};

/** Studio-wide ops flags stored in napleslist-state (not public). */
export type StudioOpsSettings = {
  /** When true, default phone-only channel may be Quo SMS. Until then, use call. */
  quoA2pSmsApproved?: boolean;
  outreachPark?: {
    detailingUntil?: string | null;
    detailingSlugs?: string[];
  };
};

export type IdeaStatus = "captured" | "exploring" | "active" | "parked";

export type Idea = {
  id: string;
  title: string;
  category: string;
  notes: string;
  status: IdeaStatus;
  createdAt: string;
};

export type ConversionBucket = {
  key: string;
  total: number;
  positive: number;
  rate: number;
};

export type ConversionSignals = {
  byChannel: ConversionBucket[];
  byCategory: ConversionBucket[];
  recentLessons: string[];
  interactionCount: number;
};

export type GrokEventType =
  | "exception_approved"
  | "exception_rejected"
  | "rule_saved"
  | "weights_updated"
  | "interaction_logged"
  | "stripe_payment_received"
  | "stripe_payment_failed"
  | "stripe_refund_updated"
  | "stripe_dispute_updated"
  | "save_hey_draft"
  | "ping"
  | "lead_submitted"
  | "quote_request"
  | "vendor_application"
  | "claim_listing"
  | "newsletter_signup";

export type GrokWebhookPayload = {
  eventType: GrokEventType;
  exceptionId: string | null;
  vendorId: string | null;
  vendorName: string | null;
  category: string | null;
  reasonCode: string | null;
  actionTaken: string | null;
  note: string | null;
  recommendedAction: string | null;
  ruleText: string | null;
  to?: string | null;
  from?: string | null;
  subject?: string | null;
  body?: string | null;
  timestamp: string;
  kind?: string | null;
  applicationId?: string | null;
  clientSubmissionId?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  message?: string | null;
  serviceCategory?: string | null;
  vendorSlug?: string | null;
  vendorPhone?: string | null;
  vendorEmail?: string | null;
  source?: string | null;
  totalSubscribers?: number | null;
  account?: string | null;
};

export type StorageStatus = {
  mode: "persistent" | "memory";
  label: string;
  path: string;
};

export type StripeSubscriptionRecord = {
  id: string;
  customerId: string | null;
  customerEmail: string | null;
  businessName: string | null;
  status: string;
  amount: number;
  interval: StripePlanInterval | null;
  monthlyAmount: number;
  listingTier: ListingTier | null;
  dealKind: DealKind;
  vendorId: string | null;
  checkoutSessionId: string | null;
  priceId: string | null;
  updatedAt: string;
};

import { seedExceptions, seedMetrics } from "@/data/exceptions";
import { seedVendors } from "@/data/vendors";
import { DEFAULT_WEIGHTS, normalizeWeights } from "@/lib/triage-scoring";
import type {
  Application,
  DecisionRecord,
  ExceptionItem,
  ExceptionType,
  ScoringWeights,
  StandingRule,
  Subscriber,
  TriageDecision,
  Vendor,
  VendorMetrics,
} from "@/lib/types";

type StoreShape = {
  vendors: Vendor[];
  applications: Application[];
  subscribers: Subscriber[];
  exceptions: ExceptionItem[];
  decisions: DecisionRecord[];
  rules: StandingRule[];
  metrics: VendorMetrics[];
  weights: ScoringWeights;
};

const globalStore = globalThis as typeof globalThis & {
  __naplesListStore?: StoreShape;
};

function createStore(): StoreShape {
  return {
    vendors: structuredClone(seedVendors),
    applications: [],
    subscribers: [],
    exceptions: structuredClone(seedExceptions),
    decisions: [],
    rules: [],
    metrics: structuredClone(seedMetrics),
    weights: { ...DEFAULT_WEIGHTS },
  };
}

function store(): StoreShape {
  if (!globalStore.__naplesListStore) {
    globalStore.__naplesListStore = createStore();
  }
  if (!globalStore.__naplesListStore.weights) {
    globalStore.__naplesListStore.weights = { ...DEFAULT_WEIGHTS };
  }
  return globalStore.__naplesListStore;
}

export function listVendors(): Vendor[] {
  return store().vendors;
}

export function getVendorBySlug(slug: string): Vendor | undefined {
  return store().vendors.find((vendor) => vendor.slug === slug);
}

export function getVendorById(id: string): Vendor | undefined {
  return store().vendors.find((vendor) => vendor.id === id);
}

export function upsertVendor(vendor: Vendor): Vendor {
  const vendors = store().vendors;
  const index = vendors.findIndex((item) => item.id === vendor.id);
  if (index >= 0) {
    vendors[index] = vendor;
  } else {
    vendors.push(vendor);
  }
  return vendor;
}

export function updateVendor(
  id: string,
  patch: Partial<Vendor>,
): Vendor | undefined {
  const vendor = getVendorById(id);
  if (!vendor) return undefined;
  const next = { ...vendor, ...patch, id: vendor.id, slug: vendor.slug };
  return upsertVendor(next);
}

export function addApplication(application: Application): Application {
  store().applications.unshift(application);
  return application;
}

export function listApplications(): Application[] {
  return store().applications;
}

export function addSubscriber(subscriber: Subscriber): Subscriber {
  const existing = store().subscribers.find(
    (item) => item.email === subscriber.email,
  );
  if (existing) return existing;
  store().subscribers.unshift(subscriber);
  return subscriber;
}

export function listSubscribers(): Subscriber[] {
  return store().subscribers;
}

export function listExceptions(): ExceptionItem[] {
  return store().exceptions;
}

export function getException(id: string): ExceptionItem | undefined {
  return store().exceptions.find((item) => item.id === id);
}

export function listDecisions(): DecisionRecord[] {
  return store().decisions;
}

export function listRules(): StandingRule[] {
  return store().rules;
}

export function listMetrics(): VendorMetrics[] {
  return store().metrics;
}

export function getWeights(): ScoringWeights {
  return store().weights;
}

export function saveWeights(weights: ScoringWeights): ScoringWeights {
  store().weights = normalizeWeights(weights);
  return store().weights;
}

export function recordDecision(input: {
  exceptionId: string;
  patrickDecision: TriageDecision;
  reason: string;
  promotedToRule: boolean;
  ruleText?: string;
}): { decision: DecisionRecord; exception: ExceptionItem; rule?: StandingRule } {
  const exception = getException(input.exceptionId);
  if (!exception) {
    throw new Error("Exception not found");
  }

  const statusMap = {
    approve: "approved",
    modify: "modified",
    defer: "deferred",
    reject: "rejected",
  } as const;

  exception.status = statusMap[input.patrickDecision];

  const decision: DecisionRecord = {
    id: `dec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    exceptionId: exception.id,
    exceptionType: exception.type,
    entityId: exception.entityId,
    aiRecommendation: exception.recommendation,
    patrickDecision: input.patrickDecision,
    reason: input.reason,
    promotedToRule: input.promotedToRule,
    ruleText: input.ruleText,
  };
  store().decisions.unshift(decision);

  let rule: StandingRule | undefined;
  if (input.promotedToRule && input.ruleText) {
    rule = {
      id: `rule-${Date.now()}`,
      exceptionType: exception.type,
      rule: input.ruleText,
      createdAt: decision.timestamp,
      sourceDecisionId: decision.id,
      consistentDecisions: countConsistentDecisions(exception.type),
    };
    store().rules.unshift(rule);
  }

  return { decision, exception, rule };
}

export function addRule(rule: StandingRule): StandingRule {
  store().rules.unshift(rule);
  return rule;
}

function countConsistentDecisions(type: ExceptionType): number {
  const decisions = store().decisions.filter((item) => item.exceptionType === type);
  if (decisions.length === 0) return 0;
  const latest = decisions[0]?.patrickDecision;
  return decisions.filter((item) => item.patrickDecision === latest).length;
}

export function autonomyFor(type: ExceptionType) {
  const consistentDecisions = countConsistentDecisions(type);
  const threshold = 5;
  const ready = consistentDecisions >= threshold;
  return {
    exceptionType: type,
    consistentDecisions,
    threshold,
    ready,
    label: ready
      ? "Ready for Agent Auto-Run"
      : consistentDecisions === 0
        ? "Human-in-the-Loop"
        : `${consistentDecisions}/${threshold} consistent decisions`,
  };
}

export function revenueSummary() {
  const vendors = listVendors();
  const paying = vendors.filter((vendor) => vendor.mrr > 0);
  const mrr = paying.reduce((sum, vendor) => sum + vendor.mrr, 0);
  return {
    mrr,
    payingAccounts: paying.length,
    vendorCount: vendors.length,
    preferredCount: vendors.filter((vendor) => vendor.listingTier === "preferred")
      .length,
    anchorCount: vendors.filter((vendor) => vendor.listingTier === "anchor").length,
    applicationCount: listApplications().length,
    subscriberCount: listSubscribers().length,
    openExceptions: listExceptions().filter((item) => item.status === "open").length,
    decisionCount: listDecisions().length,
    ruleCount: listRules().length,
  };
}

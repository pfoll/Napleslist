import { get, put } from "@vercel/blob";
import { seedExceptions, seedMetrics } from "@/data/exceptions";
import { seedIdeas } from "@/data/ideas";
import { seedVendors } from "@/data/vendors";
import { applyDirectoryCatalogUpgrade } from "@/lib/directory-upgrade";
import { ensureFoundingPitchExceptions } from "@/lib/founding-pitch-queue";
import {
  decisionMakerFromText,
  normalizeOpsOutreach,
  normalizeOutreachDeliverable,
  sanitizeStaleDeadlineCopy,
} from "@/lib/outreach-channel";
import { applyDetailingOutreachPark } from "@/lib/outreach-park";
import { todayIso } from "@/lib/studio-dates";
import {
  normalizeCategory,
  normalizeVendorRecord,
  sanitizePublicVendor,
  vendorsChanged,
  type PublicVendor,
} from "@/lib/vendor-sanitize";
import { clearInactiveQueueAgentWork } from "@/lib/queue-review";
import { DEFAULT_WEIGHTS, normalizeWeights } from "@/lib/triage-scoring";
import type {
  AgentDeliverable,
  AgentStatus,
  Application,
  ConversionBucket,
  ConversionSignals,
  DecisionRecord,
  ExceptionItem,
  ExceptionType,
  Idea,
  Interaction,
  QueuedSmsDraft,
  ScoringWeights,
  StandingRule,
  StorageStatus,
  StripeSubscriptionRecord,
  Subscriber,
  TriageDecision,
  Vendor,
  VendorEventCounters,
  VendorEventType,
  VendorMetrics,
} from "@/lib/types";
import { applyVendorEvent, emptyVendorEventCounters } from "@/lib/vendor-events";

const BLOB_PATH = "ops/napleslist-state.json";
const POSITIVE_OUTCOMES = new Set(["interested", "booked_followup", "closed_won"]);

type StoreShape = {
  vendors: Vendor[];
  applications: Application[];
  subscribers: Subscriber[];
  exceptions: ExceptionItem[];
  decisions: DecisionRecord[];
  rules: StandingRule[];
  metrics: VendorMetrics[];
  weights: ScoringWeights;
  interactions: Interaction[];
  ideas: Idea[];
  stripeSubscriptions: StripeSubscriptionRecord[];
  processedStripeEvents: string[];
  quoteRequests: Record<string, number>;
  vendorEvents: Record<string, VendorEventCounters>;
  smsQueue?: QueuedSmsDraft[];
};

/** License cleanup keeps only numbers, so save any named qualifier first. */
function keepLicenseQualifier(vendor: Vendor): Vendor {
  if (vendor.decisionMakerName) return vendor;
  const found = decisionMakerFromText(vendor.license);
  return found
    ? { ...vendor, decisionMakerName: found.name, decisionMakerTitle: found.title, decisionMakerSource: "License record" }
    : vendor;
}

const globalStore = globalThis as typeof globalThis & {
  __naplesListStore?: StoreShape;
  __naplesListHydrate?: Promise<StoreShape>;
};

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function storageStatus(): StorageStatus {
  if (blobEnabled()) {
    return {
      mode: "persistent",
      label: "Persistent (Vercel Blob)",
      path: BLOB_PATH,
    };
  }
  return {
    mode: "memory",
    label: "Local Memory",
    path: BLOB_PATH,
  };
}

function createStore(): StoreShape {
  const seeded: StoreShape = {
    vendors: applyDirectoryCatalogUpgrade(structuredClone(seedVendors)).map(
      normalizeVendorRecord,
    ),
    applications: [],
    subscribers: [],
    exceptions: structuredClone(seedExceptions).map(normalizeException),
    decisions: [],
    rules: [],
    metrics: structuredClone(seedMetrics),
    weights: { ...DEFAULT_WEIGHTS },
    interactions: [],
    ideas: structuredClone(seedIdeas),
    stripeSubscriptions: [],
    processedStripeEvents: [],
    quoteRequests: {},
    vendorEvents: {},
    smsQueue: [],
  };
  ensureFoundingPitchExceptions(seeded);
  applyDetailingOutreachPark(seeded, todayIso());
  clearInactiveQueueAgentWork(seeded.exceptions, seeded.decisions);
  return seeded;
}

export function normalizeVendorCategory(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) {
    throw new Error("Vendor category is required");
  }
  return normalizeCategory(trimmed);
}

export { normalizeVendorRecord, sanitizePublicVendor };
export type { PublicVendor };

function dedupeVendorsBySlug(vendors: Vendor[]): Vendor[] {
  const seen = new Set<string>();
  const unique: Vendor[] = [];
  for (const vendor of vendors) {
    const slug = vendor.slug.trim();
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    unique.push(normalizeVendorRecord(keepLicenseQualifier(vendor)));
  }
  return unique;
}

const DEFAULT_SCORING: ExceptionItem["scoring"] = {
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
};

function normalizeException(exception: ExceptionItem): ExceptionItem {
  return {
    ...exception,
    id: exception.id || "ex-unknown",
    entityId: exception.entityId || "",
    entityLabel: exception.entityLabel || "Unknown",
    title: exception.title || "Untitled action",
    why: exception.why || "",
    reasonCode: exception.reasonCode || "DATA_POSSIBLE_DUPE",
    scoring: { ...DEFAULT_SCORING, ...(exception.scoring ?? {}) },
    agentStatus: exception.agentStatus ?? "idle",
    snoozedUntil: exception.snoozedUntil ?? null,
  };
}

function foundingPitchExceptionsNeedPersist(
  before: ExceptionItem[] | undefined,
  after: ExceptionItem[],
): boolean {
  if (!Array.isArray(before)) return after.length > 0;
  if (before.length !== after.length) return true;
  const previous = new Map(before.map((item) => [item.id, item]));
  return after.some((item) => {
    const prior = previous.get(item.id);
    return (
      !prior ||
      prior.status !== item.status ||
      prior.entityId !== item.entityId ||
      prior.entityLabel !== item.entityLabel ||
      (prior.agentStatus ?? "idle") !== (item.agentStatus ?? "idle") ||
      (prior.snoozedUntil ?? null) !== (item.snoozedUntil ?? null)
    );
  });
}

function queueDecisionsNeedPersist(
  before: StoreShape["decisions"] | undefined,
  after: StoreShape["decisions"],
): boolean {
  if (!Array.isArray(before)) return false;
  if (before.length !== after.length) return true;
  const previous = new Map(before.map((item) => [item.id, item]));
  return after.some((item) => {
    const prior = previous.get(item.id);
    return !prior || (prior.agentStatus ?? "idle") !== (item.agentStatus ?? "idle");
  });
}

export function mergeDeliverable(
  current: AgentDeliverable | undefined,
  incoming: Partial<AgentDeliverable>,
): AgentDeliverable {
  return {
    channel: incoming.channel ?? current?.channel ?? "email",
    to: incoming.to ?? current?.to ?? "",
    subject: incoming.subject ?? current?.subject ?? "",
    body: incoming.body ?? current?.body ?? "",
    checkoutLinks: incoming.checkoutLinks ?? current?.checkoutLinks,
    heyDraftUrl:
      incoming.heyDraftUrl !== undefined
        ? incoming.heyDraftUrl
        : (current?.heyDraftUrl ?? null),
    heyDraftId:
      incoming.heyDraftId !== undefined
        ? incoming.heyDraftId
        : (current?.heyDraftId ?? null),
    updatedAt: incoming.updatedAt ?? new Date().toISOString(),
  };
}

function applyAgentPatch(
  target: {
    agentStatus?: AgentStatus;
    agentSummary?: string;
    agentDispatchedAt?: string;
    deliverable?: AgentDeliverable;
  },
  input: {
    agentStatus?: AgentStatus;
    agentSummary?: string;
    agentDispatchedAt?: string;
    deliverable?: Partial<AgentDeliverable>;
  },
  dispatchedAt: string,
  context: { vendor?: Vendor; founding: boolean; editorial: boolean },
) {
  if (input.agentStatus) {
    target.agentStatus = input.agentStatus;
    if (
      input.agentStatus === "dispatched" ||
      input.agentStatus === "working" ||
      input.agentStatus === "saving_draft"
    ) {
      target.agentDispatchedAt = target.agentDispatchedAt ?? dispatchedAt;
    }
  }
  if (input.agentSummary !== undefined) {
    target.agentSummary = context.founding
      ? sanitizeStaleDeadlineCopy(input.agentSummary)
      : input.agentSummary;
  }
  if (input.deliverable) {
    const merged = mergeDeliverable(target.deliverable, input.deliverable);
    const locked = input.deliverable.channelLocked ?? target.deliverable?.channelLocked;
    target.deliverable = normalizeOutreachDeliverable(
      locked === undefined ? merged : { ...merged, channelLocked: locked },
      context.vendor,
      context.founding,
      context.editorial,
    );
  }
}

function mergeSeedRecords<T>(current: T[], seed: T[], key: (item: T) => string): T[] {
  const seen = new Set(current.map(key));
  const missing = seed.filter((item) => !seen.has(key(item)));
  return missing.length ? [...current, ...structuredClone(missing)] : current;
}

function hydrateShape(raw: Partial<StoreShape> | null | undefined): StoreShape {
  const seeded = createStore();
  if (!raw || !Array.isArray(raw.vendors)) return seeded;
  const hydrated: StoreShape = {
    vendors: applyDirectoryCatalogUpgrade(
      dedupeVendorsBySlug(mergeSeedRecords(raw.vendors, seedVendors, (item) => item.id)),
    ).map(normalizeVendorRecord),
    applications: Array.isArray(raw.applications) ? raw.applications : [],
    subscribers: Array.isArray(raw.subscribers) ? raw.subscribers : [],
    exceptions: mergeSeedRecords(
      (raw.exceptions ?? []).map(normalizeException),
      seedExceptions.map(normalizeException),
      (item) => item.id,
    ),
    decisions: Array.isArray(raw.decisions) ? raw.decisions.map((item) => ({ ...item })) : [],
    rules: Array.isArray(raw.rules) ? raw.rules : [],
    metrics: mergeSeedRecords(raw.metrics ?? [], seedMetrics, (item) => item.vendorId),
    weights: raw.weights ? normalizeWeights(raw.weights) : { ...DEFAULT_WEIGHTS },
    interactions: Array.isArray(raw.interactions) ? raw.interactions : [],
    ideas: mergeSeedRecords(raw.ideas ?? [], seedIdeas, (item) => item.id),
    stripeSubscriptions: Array.isArray(raw.stripeSubscriptions)
      ? raw.stripeSubscriptions
      : [],
    processedStripeEvents: Array.isArray(raw.processedStripeEvents)
      ? raw.processedStripeEvents
      : [],
    quoteRequests:
      raw.quoteRequests && typeof raw.quoteRequests === "object" ? raw.quoteRequests : {},
    vendorEvents:
      raw.vendorEvents && typeof raw.vendorEvents === "object" ? raw.vendorEvents : {},
    smsQueue: Array.isArray(raw.smsQueue) ? raw.smsQueue : [],
  };
  ensureFoundingPitchExceptions(hydrated);
  normalizeOpsOutreach(hydrated);
  applyDetailingOutreachPark(hydrated, todayIso());
  clearInactiveQueueAgentWork(hydrated.exceptions, hydrated.decisions);
  return hydrated;
}

async function readBlobState(): Promise<StoreShape | null> {
  const result = await get(BLOB_PATH, {
    access: "private",
    useCache: false,
  });
  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }
  const text = await new Response(result.stream).text();
  if (!text.trim()) return null;
  const parsed = JSON.parse(text) as Partial<StoreShape>;
  const hydrated = hydrateShape(parsed);
  const vendorsNeedPersist =
    Array.isArray(parsed.vendors) &&
    (parsed.vendors.length !== hydrated.vendors.length ||
      vendorsChanged(parsed.vendors, hydrated.vendors));
  const exceptionsChanged = foundingPitchExceptionsNeedPersist(
    parsed.exceptions,
    hydrated.exceptions,
  );
  const decisionsChanged = queueDecisionsNeedPersist(
    parsed.decisions,
    hydrated.decisions,
  );
  if (vendorsNeedPersist || exceptionsChanged || decisionsChanged) {
    await writeBlobState(hydrated);
  }
  return hydrated;
}

async function writeBlobState(state: StoreShape): Promise<void> {
  await put(BLOB_PATH, JSON.stringify(state), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}

function memoryStore(): StoreShape {
  if (!globalStore.__naplesListStore) {
    globalStore.__naplesListStore = createStore();
  }
  if (!globalStore.__naplesListStore.weights) {
    globalStore.__naplesListStore.weights = { ...DEFAULT_WEIGHTS };
  }
  if (!globalStore.__naplesListStore.interactions) {
    globalStore.__naplesListStore.interactions = [];
  }
  if (!globalStore.__naplesListStore.ideas) {
    globalStore.__naplesListStore.ideas = structuredClone(seedIdeas);
  }
  if (!globalStore.__naplesListStore.stripeSubscriptions) {
    globalStore.__naplesListStore.stripeSubscriptions = [];
  }
  if (!globalStore.__naplesListStore.processedStripeEvents) {
    globalStore.__naplesListStore.processedStripeEvents = [];
  }
  if (!globalStore.__naplesListStore.quoteRequests) {
    globalStore.__naplesListStore.quoteRequests = {};
  }
  if (!globalStore.__naplesListStore.vendorEvents) {
    globalStore.__naplesListStore.vendorEvents = {};
  }
  globalStore.__naplesListStore.vendors = applyDirectoryCatalogUpgrade(
    dedupeVendorsBySlug(globalStore.__naplesListStore.vendors),
  ).map(normalizeVendorRecord);
  ensureFoundingPitchExceptions(globalStore.__naplesListStore);
  applyDetailingOutreachPark(globalStore.__naplesListStore, todayIso());
  clearInactiveQueueAgentWork(
    globalStore.__naplesListStore.exceptions,
    globalStore.__naplesListStore.decisions,
  );
  return globalStore.__naplesListStore;
}

async function hydrateFromBlob(): Promise<StoreShape> {
  try {
    const remote = await readBlobState();
    if (remote) {
      globalStore.__naplesListStore = remote;
      return remote;
    }
    const seeded = createStore();
    globalStore.__naplesListStore = seeded;
    await writeBlobState(seeded);
    return seeded;
  } catch {
    return memoryStore();
  }
}

async function ready(): Promise<StoreShape> {
  const state = !blobEnabled()
    ? memoryStore()
    : await (() => {
        if (!globalStore.__naplesListHydrate) {
          globalStore.__naplesListHydrate = hydrateFromBlob().finally(() => {
            globalStore.__naplesListHydrate = undefined;
          });
        }
        return globalStore.__naplesListHydrate;
      })();
  const foundingPitchChanged = ensureFoundingPitchExceptions(state);
  const parkChanged = applyDetailingOutreachPark(state, todayIso());
  const inactiveQueueChanged = clearInactiveQueueAgentWork(
    state.exceptions,
    state.decisions,
  );
  if (foundingPitchChanged || parkChanged || inactiveQueueChanged) {
    await persist(state);
  }
  return state;
}

async function persist(state: StoreShape): Promise<void> {
  globalStore.__naplesListStore = state;
  if (!blobEnabled()) return;
  await writeBlobState(state);
}

export async function listVendors(): Promise<Vendor[]> {
  return (await ready()).vendors.map(normalizeVendorRecord);
}

export async function listPublicVendors(): Promise<PublicVendor[]> {
  return (await listVendors()).map(sanitizePublicVendor);
}

export async function getVendorBySlug(slug: string): Promise<Vendor | undefined> {
  return (await ready()).vendors
    .map(normalizeVendorRecord)
    .find((vendor) => vendor.slug === slug);
}

export async function getPublicVendorBySlug(
  slug: string,
): Promise<PublicVendor | undefined> {
  const vendor = await getVendorBySlug(slug);
  return vendor ? sanitizePublicVendor(vendor) : undefined;
}

export async function getVendorById(id: string): Promise<Vendor | undefined> {
  return (await ready()).vendors.find((vendor) => vendor.id === id);
}

export async function upsertVendor(vendor: Vendor): Promise<Vendor> {
  const state = await ready();
  vendor = normalizeVendorRecord({
    ...keepLicenseQualifier(vendor),
    category: normalizeVendorCategory(vendor.category),
  });
  state.vendors = dedupeVendorsBySlug(state.vendors);
  const slugIndex = state.vendors.findIndex((item) => item.slug === vendor.slug);
  const idIndex = state.vendors.findIndex((item) => item.id === vendor.id);
  if (slugIndex >= 0) {
    const existing = state.vendors[slugIndex];
    const contentChanged =
      existing.blurb !== vendor.blurb ||
      existing.phone !== vendor.phone ||
      existing.license !== vendor.license ||
      existing.address !== vendor.address ||
      existing.category !== vendor.category ||
      existing.displayName !== vendor.displayName ||
      existing.website !== vendor.website ||
      existing.serviceArea !== vendor.serviceArea;
    const next = {
      ...vendor,
      id: existing.id,
      slug: existing.slug,
      updatedAt: contentChanged
        ? new Date().toISOString().slice(0, 10)
        : existing.updatedAt ?? vendor.updatedAt,
    };
    state.vendors[slugIndex] = next;
    if (idIndex >= 0 && idIndex !== slugIndex) {
      state.vendors.splice(idIndex, 1);
    }
    await persist(state);
    return next;
  }
  if (idIndex >= 0) {
    state.vendors[idIndex] = {
      ...vendor,
      updatedAt: vendor.updatedAt ?? new Date().toISOString().slice(0, 10),
    };
  } else {
    state.vendors.push({
      ...vendor,
      updatedAt: vendor.updatedAt ?? new Date().toISOString().slice(0, 10),
    });
  }
  await persist(state);
  return vendor;
}

export async function ensureFoundingPitchQueue(): Promise<void> {
  const state = await ready();
  const foundingPitchChanged = ensureFoundingPitchExceptions(state);
  const parkChanged = applyDetailingOutreachPark(state, todayIso());
  const inactiveQueueChanged = clearInactiveQueueAgentWork(
    state.exceptions,
    state.decisions,
  );
  if (foundingPitchChanged || parkChanged || inactiveQueueChanged) {
    await persist(state);
  }
}

export async function deleteVendor(id: string): Promise<Vendor | undefined> {
  const state = await ready();
  const vendor = state.vendors.find((item) => item.id === id);
  if (!vendor) return undefined;
  state.vendors = state.vendors.filter((item) => item.id !== id);
  await persist(state);
  return vendor;
}

export async function updateVendor(
  id: string,
  patch: Partial<Vendor>,
): Promise<Vendor | undefined> {
  const vendor = await getVendorById(id);
  if (!vendor) return undefined;
  const next = {
    ...vendor,
    ...patch,
    id: vendor.id,
    slug: vendor.slug,
    category: patch.category ? normalizeVendorCategory(patch.category) : vendor.category,
  };
  return upsertVendor(next);
}

export async function addApplication(application: Application): Promise<Application> {
  const state = await ready();
  state.applications.unshift(application);
  if (application.kind === "quote-request") {
    const vendor = application.vendorSlug
      ? state.vendors.find((item) => item.slug === application.vendorSlug)
      : undefined;
    const keys = [
      application.category,
      vendor?.demandCategory,
      vendor?.category,
    ].filter((value): value is string => Boolean(value));
    for (const key of new Set(keys)) {
      state.quoteRequests[key] = (state.quoteRequests[key] ?? 0) + 1;
    }
    if (vendor) {
      recordVendorEventOnState(state, vendor.id, "quote_requests");
    }
  }
  await persist(state);
  return application;
}

export async function listQuoteRequests(): Promise<Record<string, number>> {
  return { ...(await ready()).quoteRequests };
}

export async function incrementQuoteRequests(category: string): Promise<Record<string, number>> {
  const state = await ready();
  state.quoteRequests[category] = (state.quoteRequests[category] ?? 0) + 1;
  await persist(state);
  return { ...state.quoteRequests };
}

export async function listApplications(): Promise<Application[]> {
  return (await ready()).applications;
}

export async function addSubscriber(subscriber: Subscriber): Promise<Subscriber> {
  const state = await ready();
  const existing = state.subscribers.find((item) => item.email === subscriber.email);
  if (existing) return existing;
  state.subscribers.unshift(subscriber);
  await persist(state);
  return subscriber;
}

export async function listSubscribers(): Promise<Subscriber[]> {
  return (await ready()).subscribers;
}

function subscriberDomain(email: string): string {
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at < 0 || at === normalized.length - 1) return "";
  return normalized.slice(at + 1);
}

export async function removeSubscribers(input: {
  emails?: string[];
  domains?: string[];
}): Promise<{
  removedCount: number;
  remainingCount: number;
  removedEmails: string[];
}> {
  const emails = new Set(
    (input.emails ?? [])
      .map((value) => String(value ?? "").trim().toLowerCase())
      .filter(Boolean),
  );
  const domains = new Set(
    (input.domains ?? [])
      .map((value) => String(value ?? "").trim().toLowerCase().replace(/^@/, ""))
      .filter(Boolean),
  );
  const state = await ready();
  const removedEmails: string[] = [];
  state.subscribers = state.subscribers.filter((subscriber) => {
    const email = subscriber.email.trim().toLowerCase();
    const domain = subscriberDomain(email);
    const matched = emails.has(email) || (domain !== "" && domains.has(domain));
    if (matched) removedEmails.push(subscriber.email);
    return !matched;
  });
  if (removedEmails.length) {
    await persist(state);
  }
  return {
    removedCount: removedEmails.length,
    remainingCount: state.subscribers.length,
    removedEmails,
  };
}

export async function listExceptions(): Promise<ExceptionItem[]> {
  return (await ready()).exceptions;
}

export async function getException(id: string): Promise<ExceptionItem | undefined> {
  return (await ready()).exceptions.find((item) => item.id === id);
}

export async function listDecisions(): Promise<DecisionRecord[]> {
  return (await ready()).decisions;
}

export async function listRules(): Promise<StandingRule[]> {
  return (await ready()).rules;
}

export async function listMetrics(): Promise<VendorMetrics[]> {
  return (await ready()).metrics;
}

function recordVendorEventOnState(
  state: StoreShape,
  vendorId: string,
  eventType: VendorEventType,
): VendorEventCounters {
  const next = applyVendorEvent(state.vendorEvents[vendorId], vendorId, eventType);
  state.vendorEvents[vendorId] = next;
  const metricIndex = state.metrics.findIndex((item) => item.vendorId === vendorId);
  const existing = metricIndex >= 0 ? state.metrics[metricIndex] : undefined;
  const synced: VendorMetrics = {
    vendorId,
    profileViews: next.profile_views,
    callClicks: next.call_clicks,
    quoteClicks: next.quote_requests,
    newsletterImpressions: existing?.newsletterImpressions ?? 0,
    nextSpotlightDate:
      existing?.nextSpotlightDate ?? "After first paid Preferred month",
  };
  if (metricIndex >= 0) {
    state.metrics[metricIndex] = synced;
  } else {
    state.metrics.push(synced);
  }
  return next;
}

export async function incrementVendorEvent(input: {
  vendorId?: string;
  vendorSlug?: string;
  eventType: VendorEventType;
}): Promise<VendorEventCounters | undefined> {
  const state = await ready();
  const vendor = input.vendorId
    ? state.vendors.find((item) => item.id === input.vendorId)
    : input.vendorSlug
      ? state.vendors.find((item) => item.slug === input.vendorSlug)
      : undefined;
  if (!vendor) return undefined;
  const counters = recordVendorEventOnState(state, vendor.id, input.eventType);
  await persist(state);
  return counters;
}

export async function listVendorEvents(): Promise<VendorEventCounters[]> {
  const state = await ready();
  return state.vendors.map(
    (vendor) => state.vendorEvents[vendor.id] ?? emptyVendorEventCounters(vendor.id),
  );
}

export async function getVendorEvents(
  vendorId: string,
): Promise<VendorEventCounters> {
  const state = await ready();
  return state.vendorEvents[vendorId] ?? emptyVendorEventCounters(vendorId);
}

export async function getWeights(): Promise<ScoringWeights> {
  return (await ready()).weights;
}

export async function saveWeights(weights: ScoringWeights): Promise<ScoringWeights> {
  const state = await ready();
  state.weights = normalizeWeights(weights);
  await persist(state);
  return state.weights;
}

export async function recordDecision(input: {
  exceptionId: string;
  patrickDecision: TriageDecision;
  reason: string;
  promotedToRule: boolean;
  ruleText?: string;
}): Promise<{ decision: DecisionRecord; exception: ExceptionItem; rule?: StandingRule }> {
  const state = await ready();
  const exception = state.exceptions.find((item) => item.id === input.exceptionId);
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
  if (input.patrickDecision === "reject" || input.patrickDecision === "defer") {
    exception.agentStatus = "idle";
    exception.agentSummary = undefined;
    exception.agentDispatchedAt = undefined;
  }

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
    agentStatus: "idle",
  };
  state.decisions.unshift(decision);

  let rule: StandingRule | undefined;
  if (input.promotedToRule && input.ruleText) {
    rule = {
      id: `rule-${Date.now()}`,
      exceptionType: exception.type,
      rule: input.ruleText,
      createdAt: decision.timestamp,
      sourceDecisionId: decision.id,
      consistentDecisions: countConsistentDecisions(state, exception.type),
    };
    state.rules.unshift(rule);
  }

  await persist(state);
  return { decision, exception, rule };
}

export async function addRule(rule: StandingRule): Promise<StandingRule> {
  const state = await ready();
  state.rules.unshift(rule);
  await persist(state);
  return rule;
}

export async function updateAgentStatus(input: {
  exceptionId?: string;
  decisionId?: string;
  agentStatus?: AgentStatus;
  agentSummary?: string;
  agentDispatchedAt?: string;
  deliverable?: Partial<AgentDeliverable>;
}): Promise<{ exception?: ExceptionItem; decision?: DecisionRecord }> {
  const state = await ready();
  const dispatchedAt = input.agentDispatchedAt ?? new Date().toISOString();
  let exception: ExceptionItem | undefined;
  let decision: DecisionRecord | undefined;

  const contextFor = (entityId: string, type: ExceptionType) => ({
    vendor: state.vendors.find((vendor) => vendor.id === entityId),
    founding: type === "founding-pitch",
    editorial: type === "editorial",
  });

  if (input.exceptionId) {
    exception = state.exceptions.find((item) => item.id === input.exceptionId);
    if (exception) {
      applyAgentPatch(exception, input, dispatchedAt, contextFor(exception.entityId, exception.type));
    }
    decision =
      state.decisions.find(
        (item) => item.exceptionId === input.exceptionId && !item.callOutcome,
      ) ?? undefined;
  }

  if (input.decisionId) {
    decision = state.decisions.find((item) => item.id === input.decisionId) ?? decision;
  }

  if (decision) {
    applyAgentPatch(decision, input, dispatchedAt, contextFor(decision.entityId, decision.exceptionType));
    if (!exception) {
      exception = state.exceptions.find((item) => item.id === decision?.exceptionId);
      if (exception) {
        applyAgentPatch(exception, input, dispatchedAt, contextFor(exception.entityId, exception.type));
        exception.agentDispatchedAt =
          exception.agentDispatchedAt ?? decision.agentDispatchedAt;
      }
    }
  }

  await persist(state);
  return { exception, decision };
}

export async function saveDeliverableEdits(input: {
  exceptionId: string;
  deliverable: Pick<AgentDeliverable, "channel" | "to" | "subject" | "body" | "channelLocked">;
  agentStatus?: AgentStatus;
  agentSummary?: string;
}): Promise<{ exception: ExceptionItem; decision?: DecisionRecord }> {
  const existing = await getException(input.exceptionId);
  if (!existing) {
    throw new Error("Exception not found");
  }
  const result = await updateAgentStatus({
    exceptionId: input.exceptionId,
    agentStatus: input.agentStatus,
    agentSummary: input.agentSummary,
    deliverable: {
      ...input.deliverable,
      checkoutLinks: existing.deliverable?.checkoutLinks,
      heyDraftUrl: existing.deliverable?.heyDraftUrl ?? null,
      heyDraftId: existing.deliverable?.heyDraftId ?? null,
      updatedAt: new Date().toISOString(),
    },
  });
  if (!result.exception) {
    throw new Error("Exception not found");
  }
  return { exception: result.exception, decision: result.decision };
}

export async function listInteractions(): Promise<Interaction[]> {
  return (await ready()).interactions;
}

export async function addInteraction(interaction: Interaction): Promise<Interaction> {
  const state = await ready();
  state.interactions.unshift(interaction);
  await persist(state);
  return interaction;
}

export async function listSmsQueue(): Promise<QueuedSmsDraft[]> {
  return (await ready()).smsQueue ?? [];
}

/** Holds one approved Quo SMS draft per vendor. Nothing is sent from here. */
export async function queueSmsDraft(input: {
  vendorId: string;
  vendorName: string;
  exceptionId?: string | null;
  to: string;
  body: string;
}): Promise<{ draft: QueuedSmsDraft; exception?: ExceptionItem }> {
  const state = await ready();
  const queuedAt = new Date().toISOString();
  const exception = input.exceptionId
    ? state.exceptions.find((item) => item.id === input.exceptionId)
    : undefined;
  const draft: QueuedSmsDraft = {
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    vendorId: input.vendorId,
    vendorName: input.vendorName,
    exceptionId: exception?.id ?? null,
    to: input.to,
    body: input.body,
    status: "queued",
    queuedAt,
  };
  state.smsQueue = [draft, ...(state.smsQueue ?? []).filter((item) => item.vendorId !== input.vendorId)];
  if (exception) {
    const patch = {
      agentStatus: "completed" as const,
      agentSummary: "Quo SMS draft approved and queued",
      deliverable: { channel: "sms" as const, to: input.to, subject: "", body: input.body, channelLocked: true },
    };
    const context = { founding: exception.type === "founding-pitch", editorial: false };
    applyAgentPatch(exception, patch, queuedAt, context);
    const decision = state.decisions.find((item) => item.exceptionId === exception.id && !item.callOutcome);
    if (decision) applyAgentPatch(decision, patch, queuedAt, context);
  }
  await persist(state);
  return { draft, exception };
}

/** Records a call in the interactions ledger and the decision log together. */
export async function logCallOutcome(input: {
  interaction: Interaction;
  exceptionId?: string | null;
  script: string;
  to: string;
}): Promise<{ interaction: Interaction; decision: DecisionRecord; exception?: ExceptionItem }> {
  const state = await ready();
  const { interaction } = input;
  const exception = input.exceptionId
    ? state.exceptions.find((item) => item.id === input.exceptionId)
    : undefined;
  const summary = `Call logged: ${interaction.outcome.replaceAll("_", " ")}`;
  const decision: DecisionRecord = {
    id: `dec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: interaction.createdAt,
    exceptionId: exception?.id ?? `call-${interaction.vendorId}`,
    exceptionType: exception?.type ?? "founding-pitch",
    entityId: interaction.vendorId,
    aiRecommendation: exception?.recommendation ?? "Founding outreach call",
    patrickDecision: "approve",
    reason: interaction.summary,
    promotedToRule: false,
    agentStatus: "completed",
    agentSummary: summary,
    deliverable: { channel: "call", to: input.to, subject: "", body: input.script, updatedAt: interaction.createdAt },
    callOutcome: { outcome: interaction.outcome, vendorName: interaction.vendorName, interactionId: interaction.id },
  };
  if (exception) {
    applyAgentPatch(
      exception,
      {
        agentStatus: interaction.outcome === "no_answer" ? undefined : "completed",
        agentSummary: summary,
        deliverable: { ...decision.deliverable!, channelLocked: true },
      },
      interaction.createdAt,
      { founding: exception.type === "founding-pitch", editorial: false },
    );
  }
  state.interactions.unshift(interaction);
  state.decisions.unshift(decision);
  await persist(state);
  return { interaction, decision, exception };
}

export async function listIdeas(): Promise<Idea[]> {
  return (await ready()).ideas;
}

export async function addIdea(idea: Idea): Promise<Idea> {
  const state = await ready();
  state.ideas.unshift(idea);
  await persist(state);
  return idea;
}

export async function updateIdea(
  id: string,
  patch: Partial<Pick<Idea, "title" | "category" | "notes" | "status">>,
): Promise<Idea | undefined> {
  const state = await ready();
  const idea = state.ideas.find((item) => item.id === id);
  if (!idea) return undefined;
  Object.assign(idea, patch);
  await persist(state);
  return idea;
}

function bucketize(
  items: Interaction[],
  keyFor: (item: Interaction) => string,
): ConversionBucket[] {
  const groups = new Map<string, Interaction[]>();
  for (const item of items) {
    const key = keyFor(item);
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([key, group]) => {
      const positive = group.filter((item) => POSITIVE_OUTCOMES.has(item.outcome)).length;
      return {
        key,
        total: group.length,
        positive,
        rate: group.length ? Math.round((positive / group.length) * 100) : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}

export async function conversionSignals(): Promise<ConversionSignals> {
  const interactions = await listInteractions();
  return {
    byChannel: bucketize(interactions, (item) => item.channel),
    byCategory: bucketize(interactions, (item) => item.category || "Uncategorized"),
    recentLessons: interactions
      .map((item) => item.lessonLearned.trim())
      .filter(Boolean)
      .slice(0, 6),
    interactionCount: interactions.length,
  };
}

function countConsistentDecisions(state: StoreShape, type: ExceptionType): number {
  const decisions = state.decisions.filter((item) => item.exceptionType === type && !item.callOutcome);
  if (decisions.length === 0) return 0;
  const latest = decisions[0]?.patrickDecision;
  return decisions.filter((item) => item.patrickDecision === latest).length;
}

export async function autonomyFor(type: ExceptionType) {
  const state = await ready();
  const consistentDecisions = countConsistentDecisions(state, type);
  const threshold = 5;
  const readyForAgent = consistentDecisions >= threshold;
  return {
    exceptionType: type,
    consistentDecisions,
    threshold,
    ready: readyForAgent,
    label: readyForAgent
      ? "Ready for Agent Auto-Run"
      : consistentDecisions === 0
        ? "Human-in-the-Loop"
        : `${consistentDecisions}/${threshold} consistent decisions`,
  };
}

const LIVE_STRIPE_STATUSES = new Set(["active", "trialing"]);
const PROCESSED_EVENT_LIMIT = 500;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function liveStripeSubscriptions(
  subscriptions: StripeSubscriptionRecord[],
): StripeSubscriptionRecord[] {
  return subscriptions.filter((item) => LIVE_STRIPE_STATUSES.has(item.status));
}

export async function listStripeSubscriptions(): Promise<StripeSubscriptionRecord[]> {
  return (await ready()).stripeSubscriptions;
}

export async function addException(exception: ExceptionItem): Promise<ExceptionItem> {
  const state = await ready();
  const existing = state.exceptions.find((item) => item.id === exception.id);
  if (existing) return existing;
  state.exceptions.unshift(normalizeException(exception));
  await persist(state);
  return exception;
}

export async function commitStripeProcessing(input: {
  eventId: string;
  subscription?: StripeSubscriptionRecord;
  vendorId?: string;
  vendorPatch?: Partial<Vendor>;
  exception?: ExceptionItem;
}): Promise<{ duplicate: boolean }> {
  const state = await ready();
  if (state.processedStripeEvents.includes(input.eventId)) {
    return { duplicate: true };
  }

  if (input.subscription) {
    const incoming = input.subscription;
    let index = state.stripeSubscriptions.findIndex((item) => item.id === incoming.id);
    if (index < 0 && incoming.customerId) {
      index = state.stripeSubscriptions.findIndex(
        (item) =>
          item.customerId === incoming.customerId && item.id.startsWith("cs:"),
      );
    }
    if (index >= 0) {
      state.stripeSubscriptions[index] = {
        ...state.stripeSubscriptions[index],
        ...incoming,
      };
    } else {
      state.stripeSubscriptions.unshift(incoming);
    }
  }

  if (input.vendorId && input.vendorPatch) {
    const vendor = state.vendors.find((item) => item.id === input.vendorId);
    if (vendor) {
      Object.assign(vendor, input.vendorPatch, {
        id: vendor.id,
        slug: vendor.slug,
      });
    }
  }

  if (input.exception) {
    const existing = state.exceptions.find((item) => item.id === input.exception?.id);
    if (!existing) {
      state.exceptions.unshift(normalizeException(input.exception));
    }
  }

  state.processedStripeEvents.unshift(input.eventId);
  if (state.processedStripeEvents.length > PROCESSED_EVENT_LIMIT) {
    state.processedStripeEvents = state.processedStripeEvents.slice(
      0,
      PROCESSED_EVENT_LIMIT,
    );
  }

  await persist(state);
  return { duplicate: false };
}

export async function revenueSummary() {
  const state = await ready();
  const vendors = state.vendors;
  const stripeLedger = state.stripeSubscriptions;
  const live = liveStripeSubscriptions(stripeLedger);
  const usingStripe = stripeLedger.length > 0;
  const paying = vendors.filter((vendor) => vendor.mrr > 0);
  const mrr = usingStripe
    ? roundMoney(live.reduce((sum, item) => sum + item.monthlyAmount, 0))
    : paying.reduce((sum, vendor) => sum + vendor.mrr, 0);
  const payingAccounts = usingStripe
    ? new Set(
        live.map((item) => item.customerId || item.vendorId || item.id),
      ).size
    : paying.length;
  return {
    mrr,
    payingAccounts,
    vendorCount: vendors.length,
    preferredCount: vendors.filter((vendor) => vendor.listingTier === "preferred")
      .length,
    anchorCount: vendors.filter((vendor) => vendor.listingTier === "anchor").length,
    applicationCount: state.applications.length,
    subscriberCount: state.subscribers.length,
    openExceptions: state.exceptions.filter((item) => item.status === "open")
      .length,
    decisionCount: state.decisions.length,
    ruleCount: state.rules.length,
    interactionCount: state.interactions.length,
    ideaCount: state.ideas.length,
    stripeSubscriptionCount: stripeLedger.length,
    liveStripeSubscriptions: live.length,
  };
}

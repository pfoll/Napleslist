import { AsyncLocalStorage } from "node:async_hooks";
import { seedExceptions, seedMetrics } from "@/data/exceptions";
import { seedIdeas } from "@/data/ideas";
import { seedVendors } from "@/data/vendors";
import {
  allowSeedOnMissing,
  assertStorageWritable,
  blobTokenPresent,
  getStorageAvailability,
  compareAndSetPrivateBlobText,
  invalidateBlobTextCache,
  isStorageUnavailableError,
  markStorageUnavailable,
  readPrivateBlobText,
  shouldRetryUnavailableBlobRead,
  throwIfUnavailable,
  writePrivateBlobText,
  StorageUnavailableError,
} from "@/lib/blob-access";
import { applyDirectoryCatalogUpgrade } from "@/lib/directory-upgrade";
import { redactForbiddenPrivacyText } from "@/lib/privacy-hash";
import { getStripeRefundGate } from "@/lib/stripe-refund-gate";
import { getSubmissionIdempotencyStore } from "@/lib/submission-idempotency";
import { ensureFoundingPitchExceptions } from "@/lib/founding-pitch-queue";
import {
  normalizeOutreachDeliverable,
  sanitizeStaleDeadlineCopy,
} from "@/lib/outreach-channel";
import { applyDetailingOutreachPark } from "@/lib/outreach-park";
import { todayIso } from "@/lib/studio-dates";
import {
  normalizeCategory,
  normalizeVendorRecord,
  sanitizePublicVendor,
  type PublicVendor,
} from "@/lib/vendor-sanitize";
import { assertSealIssuanceAllowed } from "@/lib/vendor-vetting";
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
  ScoringWeights,
  StandingRule,
  StorageStatus,
  StripeDisputeRecord,
  StripePaymentRecord,
  StripeRefundRecord,
  StripeSubscriptionRecord,
  StudioOpsSettings,
  Subscriber,
  TriageDecision,
  Vendor,
  VendorEventCounters,
  VendorEventType,
  VendorMetrics,
} from "@/lib/types";
import { applyVendorEvent, emptyVendorEventCounters } from "@/lib/vendor-events";
import {
  hasRealRefundForCharge,
  isSynthesizedChargeRefundId,
  sumRefundCentsDedupeByCharge,
  synthesizedRefundIdsForCharge,
} from "@/lib/stripe-refund-dedupe";

export const BLOB_PATH = "ops/napleslist-state.json";
export { StorageUnavailableError, isStorageUnavailableError };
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
  stripePayments: StripePaymentRecord[];
  stripeRefunds: StripeRefundRecord[];
  stripeDisputes: StripeDisputeRecord[];
  processedStripeEvents: string[];
  quoteRequests: Record<string, number>;
  vendorEvents: Record<string, VendorEventCounters>;
  studioSettings?: StudioOpsSettings;
  processedFollowUpSubmissions?: string[];
  /** Operator drafts for vendors that have no open exception deliverable. */
  vendorDrafts?: Record<string, VendorOutreachDraft>;
};

export type VendorOutreachDraft = {
  channel: string;
  to: string;
  subject: string;
  body: string;
  updatedAt: string;
};

type StoreSlot = {
  __naplesListStore?: StoreShape;
  __naplesListHydrate?: Promise<StoreShape>;
  /** Revision loaded with the current snapshot. Persist CAS uses this, not a fresh read. */
  __naplesListRevision?: string;
  commitTail: Promise<unknown>;
};

const globalStore = globalThis as typeof globalThis & {
  __naplesListStore?: StoreShape;
  __naplesListHydrate?: Promise<StoreShape>;
  __naplesListRevision?: string;
};

const storeInstanceAls = new AsyncLocalStorage<StoreSlot>();

const defaultStoreSlot: StoreSlot = {
  get __naplesListStore() {
    return globalStore.__naplesListStore;
  },
  set __naplesListStore(value) {
    globalStore.__naplesListStore = value;
  },
  get __naplesListHydrate() {
    return globalStore.__naplesListHydrate;
  },
  set __naplesListHydrate(value) {
    globalStore.__naplesListHydrate = value;
  },
  get __naplesListRevision() {
    return globalStore.__naplesListRevision;
  },
  set __naplesListRevision(value) {
    globalStore.__naplesListRevision = value;
  },
  commitTail: Promise.resolve(),
};

function storeSlot(): StoreSlot {
  return storeInstanceAls.getStore() ?? defaultStoreSlot;
}

/** Test seam: run work as an independent store instance over the shared backend. */
export function createStoreInstanceForTests(): StoreSlot {
  return { commitTail: Promise.resolve() };
}

export function runWithStoreInstanceForTests<T>(
  slot: StoreSlot,
  run: () => Promise<T>,
): Promise<T> {
  return storeInstanceAls.run(slot, run);
}

let stripeCommitCasRetryEnabled = true;
let afterClaimRealRefundHook: (() => Promise<void>) | null = null;

/** Mutation seam: disabling retry must make the two-instance refund test fail. */
export function setStripeCommitCasRetryForTests(enabled: boolean): void {
  stripeCommitCasRetryEnabled = enabled;
}

/**
 * Mutation seam: run after claimRealRefund and before the ledger persist so a
 * concurrent charge.refunded can observe the SETNX charge key mid-flight.
 */
export function setAfterClaimRealRefundHookForTests(
  hook: (() => Promise<void>) | null,
): void {
  afterClaimRealRefundHook = hook;
}

function blobEnabled(): boolean {
  return blobTokenPresent();
}

export function storageStatus(): StorageStatus {
  const availability = getStorageAvailability();
  if (blobEnabled()) {
    if (!availability.available) {
      return {
        mode: "persistent",
        label: "Storage unavailable",
        path: BLOB_PATH,
      };
    }
    return {
      mode: "persistent",
      label: "Persistent (OpsStore)",
      path: BLOB_PATH,
    };
  }
  return {
    mode: "memory",
    label: "Local Memory",
    path: BLOB_PATH,
  };
}

export function storageAvailable(): boolean {
  if (!blobEnabled()) return true;
  return getStorageAvailability().available;
}

function createStore(): StoreShape {
  const vendors = applyDirectoryCatalogUpgrade(structuredClone(seedVendors)).map(
    normalizeVendorRecord,
  );
  const seeded: StoreShape = {
    vendors,
    applications: [],
    subscribers: [],
    exceptions: structuredClone(seedExceptions).map((item) =>
      normalizeException(item, vendors),
    ),
    decisions: [],
    rules: [],
    metrics: structuredClone(seedMetrics),
    weights: { ...DEFAULT_WEIGHTS },
    interactions: [],
    ideas: structuredClone(seedIdeas),
    stripeSubscriptions: [],
    stripePayments: [],
    stripeRefunds: [],
    stripeDisputes: [],
    processedStripeEvents: [],
    quoteRequests: {},
    vendorEvents: {},
    studioSettings: {},
    processedFollowUpSubmissions: [],
    vendorDrafts: {},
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
    unique.push(normalizeVendorRecord(vendor));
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

function vendorLabelForEntityId(
  entityId: string,
  vendors: Vendor[],
): string | null {
  if (!entityId) return null;
  const vendor = vendors.find((item) => item.id === entityId);
  if (!vendor) return null;
  const label = (vendor.displayName || vendor.name || "").trim();
  return label || null;
}

const NON_VENDOR_ENTITY_LABELS: Record<string, string> = {
  "receipts-month": "ROI receipts (this month)",
  "issue-next": "Newsletter: next issue",
};

export function resolveExceptionEntityLabel(
  exception: Pick<ExceptionItem, "entityId" | "entityLabel" | "title" | "type">,
  vendors: Vendor[] = [],
): string {
  const vendorLabel = vendorLabelForEntityId(exception.entityId || "", vendors);
  if (vendorLabel) return vendorLabel;
  const typed = NON_VENDOR_ENTITY_LABELS[exception.entityId || ""];
  if (typed) return typed;
  const existingLabel = exception.entityLabel?.trim() ?? "";
  if (existingLabel && existingLabel !== "Unknown") return existingLabel;
  const title = exception.title?.trim() ?? "";
  if (title) return title;
  return "Unknown";
}

function normalizeException(
  exception: ExceptionItem,
  vendors: Vendor[] = [],
): ExceptionItem {
  const base: ExceptionItem = {
    ...exception,
    id: exception.id || "ex-unknown",
    entityId: exception.entityId || "",
    entityLabel: resolveExceptionEntityLabel(exception, vendors),
    title: exception.title || "Untitled action",
    why: exception.why || "",
    reasonCode: exception.reasonCode || "DATA_POSSIBLE_DUPE",
    scoring: { ...DEFAULT_SCORING, ...(exception.scoring ?? {}) },
    agentStatus: exception.agentStatus ?? "idle",
    snoozedUntil: exception.snoozedUntil ?? null,
  };
  if (base.deliverable) {
    base.deliverable = normalizeOutreachDeliverable(base.deliverable);
  }
  if (base.title) base.title = sanitizeStaleDeadlineCopy(base.title);
  if (base.why) base.why = sanitizeStaleDeadlineCopy(base.why);
  if (base.recommendation) {
    base.recommendation = sanitizeStaleDeadlineCopy(base.recommendation);
  }
  if (base.agentSummary) {
    base.agentSummary = sanitizeStaleDeadlineCopy(base.agentSummary);
  }
  return base;
}

export function mergeDeliverable(
  current: AgentDeliverable | undefined,
  incoming: Partial<AgentDeliverable>,
): AgentDeliverable {
  const operatorSaved =
    incoming.operatorSaved === true ||
    current?.operatorSaved === true ||
    Boolean(incoming.heyDraftUrl ?? current?.heyDraftUrl) ||
    Boolean(incoming.heyDraftId ?? current?.heyDraftId);
  const merged = {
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
    operatorSaved: operatorSaved || undefined,
    updatedAt: incoming.updatedAt ?? new Date().toISOString(),
  };
  // Normalize channel (phone never typed as email) and purge stale Jan 2 copy.
  return normalizeOutreachDeliverable(merged);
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
    target.agentSummary = input.agentSummary;
  }
  if (input.deliverable) {
    target.deliverable = mergeDeliverable(target.deliverable, input.deliverable);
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
  const vendors = applyDirectoryCatalogUpgrade(
    dedupeVendorsBySlug(mergeSeedRecords(raw.vendors, seedVendors, (item) => item.id)),
  ).map(normalizeVendorRecord);
  const hydrated: StoreShape = {
    vendors,
    applications: Array.isArray(raw.applications) ? raw.applications : [],
    subscribers: Array.isArray(raw.subscribers) ? raw.subscribers : [],
    exceptions: mergeSeedRecords(
      (raw.exceptions ?? []).map((item) => normalizeException(item, vendors)),
      seedExceptions.map((item) => normalizeException(item, vendors)),
      (item) => item.id,
    ),
    decisions: Array.isArray(raw.decisions) ? raw.decisions : [],
    rules: Array.isArray(raw.rules) ? raw.rules : [],
    metrics: mergeSeedRecords(raw.metrics ?? [], seedMetrics, (item) => item.vendorId),
    weights: raw.weights ? normalizeWeights(raw.weights) : { ...DEFAULT_WEIGHTS },
    interactions: Array.isArray(raw.interactions) ? raw.interactions : [],
    ideas: mergeSeedRecords(raw.ideas ?? [], seedIdeas, (item) => item.id),
    stripeSubscriptions: Array.isArray(raw.stripeSubscriptions)
      ? raw.stripeSubscriptions
      : [],
    stripePayments: Array.isArray(raw.stripePayments) ? raw.stripePayments : [],
    stripeRefunds: Array.isArray(raw.stripeRefunds) ? raw.stripeRefunds : [],
    stripeDisputes: Array.isArray(raw.stripeDisputes) ? raw.stripeDisputes : [],
    processedStripeEvents: Array.isArray(raw.processedStripeEvents)
      ? raw.processedStripeEvents
      : [],
    quoteRequests:
      raw.quoteRequests && typeof raw.quoteRequests === "object" ? raw.quoteRequests : {},
    vendorEvents:
      raw.vendorEvents && typeof raw.vendorEvents === "object" ? raw.vendorEvents : {},
    studioSettings:
      raw.studioSettings && typeof raw.studioSettings === "object" ? raw.studioSettings : {},
    processedFollowUpSubmissions: Array.isArray(raw.processedFollowUpSubmissions)
      ? raw.processedFollowUpSubmissions
      : [],
    vendorDrafts:
      raw.vendorDrafts && typeof raw.vendorDrafts === "object" ? raw.vendorDrafts : {},
  };
  ensureFoundingPitchExceptions(hydrated);
  applyDetailingOutreachPark(hydrated, todayIso());
  clearInactiveQueueAgentWork(hydrated.exceptions, hydrated.decisions);
  return hydrated;
}

async function readBlobState(): Promise<{ state: StoreShape; revision: string } | null> {
  const outcome = await readPrivateBlobText(BLOB_PATH, { bypassCache: true });
  throwIfUnavailable(outcome);
  if (outcome.kind === "missing") return null;
  if (!outcome.text.trim()) return null;
  const parsed = JSON.parse(outcome.text) as Partial<StoreShape>;
  // Hydrate in memory only. Never write-on-read (catalog upgrades, park rules,
  // founding-pitch sync). Those land on the next explicit mutation.
  return { state: hydrateShape(parsed), revision: outcome.revision };
}

async function writeBlobState(state: StoreShape): Promise<void> {
  assertStorageWritable();
  await writePrivateBlobText(BLOB_PATH, JSON.stringify(state));
}

function memoryStore(): StoreShape {
  const slot = storeSlot();
  if (!slot.__naplesListStore) {
    slot.__naplesListStore = createStore();
  }
  const state = slot.__naplesListStore;
  if (!state.weights) {
    state.weights = { ...DEFAULT_WEIGHTS };
  }
  if (!state.interactions) {
    state.interactions = [];
  }
  if (!state.ideas) {
    state.ideas = structuredClone(seedIdeas);
  }
  if (!state.stripeSubscriptions) {
    state.stripeSubscriptions = [];
  }
  if (!state.stripePayments) {
    state.stripePayments = [];
  }
  if (!state.stripeRefunds) {
    state.stripeRefunds = [];
  }
  if (!state.stripeDisputes) {
    state.stripeDisputes = [];
  }
  if (!state.processedStripeEvents) {
    state.processedStripeEvents = [];
  }
  if (!state.quoteRequests) {
    state.quoteRequests = {};
  }
  if (!state.vendorEvents) {
    state.vendorEvents = {};
  }
  state.vendors = applyDirectoryCatalogUpgrade(
    dedupeVendorsBySlug(state.vendors),
  ).map(normalizeVendorRecord);
  ensureFoundingPitchExceptions(state);
  applyDetailingOutreachPark(state, todayIso());
  clearInactiveQueueAgentWork(state.exceptions, state.decisions);
  return state;
}

async function hydrateFromOpsStore(): Promise<StoreShape> {
  const remote = await readBlobState();
  if (remote) {
    storeSlot().__naplesListStore = remote.state;
    storeSlot().__naplesListRevision = remote.revision;
    return remote.state;
  }

  // Clean not-found only. Seed write is gated and defaults off in production.
  if (!allowSeedOnMissing()) {
    storeSlot().__naplesListStore = undefined;
    markStorageUnavailable("missing-key");
    throw new StorageUnavailableError("missing-key");
  }

  const seeded = createStore();
  storeSlot().__naplesListStore = seeded;
  await writeBlobState(seeded);
  const written = await readPrivateBlobText(BLOB_PATH, { bypassCache: true });
  storeSlot().__naplesListRevision =
    written.kind === "ok" ? written.revision : "";
  return seeded;
}

export async function ready(): Promise<StoreShape> {
  if (
    blobEnabled() &&
    !getStorageAvailability().available &&
    !shouldRetryUnavailableBlobRead()
  ) {
    storeSlot().__naplesListStore = undefined;
    const availability = getStorageAvailability();
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
      availability.lastErrorMessage ?? undefined,
    );
  }

  const slot = storeSlot();
  const state = !blobEnabled()
    ? memoryStore()
    : await (() => {
        if (!slot.__naplesListHydrate) {
          slot.__naplesListHydrate = hydrateFromOpsStore()
            .catch((error) => {
              slot.__naplesListStore = undefined;
              throw error;
            })
            .finally(() => {
              slot.__naplesListHydrate = undefined;
            });
        }
        return slot.__naplesListHydrate;
      })();

  // Apply derived queue rules in memory for this request. Do not persist on read.
  ensureFoundingPitchExceptions(state);
  applyDetailingOutreachPark(state, todayIso());
  clearInactiveQueueAgentWork(state.exceptions, state.decisions);
  return state;
}

export class OpsStoreCompareAndSetConflictError extends Error {
  readonly status = 409;
  constructor() {
    super("Ops storage revision conflict");
    this.name = "OpsStoreCompareAndSetConflictError";
  }
}

async function persist(state: StoreShape): Promise<void> {
  if (blobEnabled()) {
    assertStorageWritable();
  }
  storeSlot().__naplesListStore = state;
  if (!blobEnabled()) return;
  const expected = storeSlot().__naplesListRevision ?? "";
  const cas = await compareAndSetPrivateBlobText(BLOB_PATH, expected, JSON.stringify(state));
  if (cas.kind === "conflict") throw new OpsStoreCompareAndSetConflictError();
  storeSlot().__naplesListRevision = cas.revision;
  invalidateBlobTextCache(BLOB_PATH);
}

function dropLoadedSnapshot(): void {
  storeSlot().__naplesListStore = undefined;
  storeSlot().__naplesListHydrate = undefined;
  storeSlot().__naplesListRevision = undefined;
  invalidateBlobTextCache(BLOB_PATH);
}

let mutateCasRetryEnabled = true;

/** Mutation seam: disabling retry must surface loaded-revision CAS conflicts. */
export function setMutateCasRetryForTests(enabled: boolean): void {
  mutateCasRetryEnabled = enabled;
}

/**
 * Mutation seam: when false, key-repair recovery re-sends even if webhookState
 * is already "sent" (must make the exactly-one-webhook assertion fail).
 */
let webhookStateGateEnabled = true;
export function setWebhookStateGateForTests(enabled: boolean): void {
  webhookStateGateEnabled = enabled;
}

/**
 * Mutation seam: when false, a replay of a pending application does not
 * authorize another webhook (must make the 500-then-replay assertion fail).
 */
let pendingWebhookRetryEnabled = true;
export function setPendingWebhookRetryForTests(enabled: boolean): void {
  pendingWebhookRetryEnabled = enabled;
}

export function pendingWebhookRetryEnabledForSubmit(): boolean {
  return pendingWebhookRetryEnabled;
}

function replayNeedsWebhook(application: Application): boolean {
  if (pendingWebhookRetryEnabled && application.webhookState !== "sent") {
    return true;
  }
  return false;
}

/**
 * Apply a store mutation and persist with loaded-revision CAS.
 * On conflict, drop the snapshot and retry so the next apply sees the winner.
 */
export async function mutateNaplesListState<T>(
  apply: (state: StoreShape) => T,
): Promise<T> {
  const attempts = mutateCasRetryEnabled ? 5 : 1;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      await ready();
      const state = storeSlot().__naplesListStore!;
      const output = apply(state);
      await persist(state);
      return output;
    } catch (error) {
      lastError = error;
      if (!(error instanceof OpsStoreCompareAndSetConflictError)) throw error;
      if (!mutateCasRetryEnabled || attempt === attempts - 1) throw error;
      dropLoadedSnapshot();
    }
  }
  throw lastError;
}

export function resetNaplesListStoreMemoryForTests(): void {
  storeSlot().__naplesListStore = undefined;
  storeSlot().__naplesListHydrate = undefined;
  storeSlot().__naplesListRevision = undefined;
  mutateCasRetryEnabled = true;
  webhookStateGateEnabled = true;
  pendingWebhookRetryEnabled = true;
}

export async function listVendors(): Promise<Vendor[]> {
  return (await ready()).vendors.map(normalizeVendorRecord);
}

export async function listPublicVendors(): Promise<PublicVendor[]> {
  // Strict: throws StorageUnavailableError. Public pages catch outside
  // unstable_cache and fall back to the published seed catalog.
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
    ...vendor,
    category: normalizeVendorCategory(vendor.category),
  });
  state.vendors = dedupeVendorsBySlug(state.vendors);
  const slugIndex = state.vendors.findIndex((item) => item.slug === vendor.slug);
  const idIndex = state.vendors.findIndex((item) => item.id === vendor.id);
  if (slugIndex >= 0) {
    const existing = state.vendors[slugIndex];
    assertSealIssuanceAllowed(vendor, existing);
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
    const { revalidatePublicVendors } = await import("@/lib/public-vendors");
    await revalidatePublicVendors();
    return next;
  }
  if (idIndex >= 0) {
    assertSealIssuanceAllowed(vendor, state.vendors[idIndex]);
    state.vendors[idIndex] = {
      ...vendor,
      updatedAt: vendor.updatedAt ?? new Date().toISOString().slice(0, 10),
    };
  } else {
    assertSealIssuanceAllowed(vendor, undefined);
    state.vendors.push({
      ...vendor,
      updatedAt: vendor.updatedAt ?? new Date().toISOString().slice(0, 10),
    });
  }
  await persist(state);
  const { revalidatePublicVendors } = await import("@/lib/public-vendors");
  await revalidatePublicVendors();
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
  const { revalidatePublicVendors } = await import("@/lib/public-vendors");
  await revalidatePublicVendors();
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

export async function addApplication(
  application: Application,
): Promise<{ application: Application; created: boolean; resendWebhook?: boolean }> {
  const clientSubmissionId = application.clientSubmissionId?.trim() || "";
  const idempotency = getSubmissionIdempotencyStore();

  if (clientSubmissionId) {
    const existingId = await idempotency.get(clientSubmissionId);
    if (existingId) {
      await ready();
      // Match on clientSubmissionId only. Matching by application id is unsafe when
      // ids collide (legacy app-${Date.now()}), because unshift puts the newer row
      // first and replay of an earlier submission can return the wrong record.
      const existing = storeSlot().__naplesListStore!.applications.find(
        (item) => item.clientSubmissionId === clientSubmissionId,
      );
      if (existing) {
        if (replayNeedsWebhook(existing)) {
          return { application: existing, created: false, resendWebhook: true };
        }
        return { application: existing, created: false };
      }
    }
  }

  const result = await mutateNaplesListState((state) => {
    if (clientSubmissionId) {
      // O(n) scan of applications - follow-up: submission-id index (~1.3 ms at 100k).
      const existing = state.applications.find(
        (item) => item.clientSubmissionId === clientSubmissionId,
      );
      if (existing) {
        if (replayNeedsWebhook(existing)) {
          return { application: existing, created: false, resendWebhook: true };
        }
        return { application: existing, created: false };
      }
    }

    const stored: Application = {
      ...application,
      clientSubmissionId: clientSubmissionId || application.clientSubmissionId || null,
      webhookState: application.webhookState ?? "pending",
      webhookSentAt: application.webhookSentAt ?? null,
    };
    state.applications.unshift(stored);
    if (stored.kind === "quote-request") {
      const vendor = stored.vendorSlug
        ? state.vendors.find((item) => item.slug === stored.vendorSlug)
        : undefined;
      const keys = [
        stored.category,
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
    return { application: stored, created: true };
  });

  if (!clientSubmissionId) {
    return result;
  }

  if (result.created) {
    try {
      const claimed = await idempotency.setNx(
        clientSubmissionId,
        result.application.id,
      );
      if (!claimed) {
        await ready();
        const winner = storeSlot().__naplesListStore!.applications.find(
          (item) => item.clientSubmissionId === clientSubmissionId,
        );
        if (winner) {
          if (replayNeedsWebhook(winner)) {
            return { application: winner, created: false, resendWebhook: true };
          }
          return { application: winner, created: false };
        }
      }
    } catch (error) {
      // Record persisted; key write failed. A later retry repairs the key and
      // may recover delivery only when webhookState !== "sent".
      console.error("[napleslist] submission idempotency key write failed", {
        clientSubmissionId,
        applicationId: result.application.id,
        reason: error instanceof Error ? error.message : "key write failed",
      });
    }
    return result;
  }

  // Scan found an existing row (key miss). Repair the key for future lookups.
  // Key repair/expiry must not trigger a send on their own: only a durable
  // webhookState !== "sent" on the repaired row authorizes recovery dispatch.
  let repaired = false;
  try {
    repaired = await idempotency.setNx(
      clientSubmissionId,
      result.application.id,
    );
  } catch (error) {
    console.error("[napleslist] submission idempotency key repair failed", {
      clientSubmissionId,
      applicationId: result.application.id,
      reason: error instanceof Error ? error.message : "key repair failed",
    });
  }

  await ready();
  const latest = storeSlot().__naplesListStore!.applications.find(
    (item) => item.id === result.application.id,
  );
  const resolved = latest ?? result.application;
  const allowResend =
    replayNeedsWebhook(resolved) ||
    (repaired &&
      (!webhookStateGateEnabled || resolved.webhookState !== "sent"));
  if (allowResend) {
    return { application: resolved, created: false, resendWebhook: true };
  }

  return { application: resolved, created: false };
}

/** Mark Grok webhook delivery as sent via loaded-revision CAS. */
export async function markApplicationWebhookSent(
  applicationId: string,
  sentAt: string = new Date().toISOString(),
): Promise<Application | null> {
  return mutateNaplesListState((state) => {
    const index = state.applications.findIndex((item) => item.id === applicationId);
    if (index < 0) return null;
    const current = state.applications[index]!;
    if (current.webhookState === "sent") {
      return current;
    }
    const next: Application = {
      ...current,
      webhookState: "sent",
      webhookSentAt: sentAt,
    };
    state.applications[index] = next;
    return next;
  });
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

  if (input.exceptionId) {
    exception = state.exceptions.find((item) => item.id === input.exceptionId);
    if (exception) {
      applyAgentPatch(exception, input, dispatchedAt);
    }
    decision =
      state.decisions.find((item) => item.exceptionId === input.exceptionId) ??
      undefined;
  }

  if (input.decisionId) {
    decision = state.decisions.find((item) => item.id === input.decisionId) ?? decision;
  }

  if (decision) {
    applyAgentPatch(decision, input, dispatchedAt);
    if (!exception) {
      exception = state.exceptions.find((item) => item.id === decision?.exceptionId);
      if (exception) {
        applyAgentPatch(exception, input, dispatchedAt);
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
  deliverable: Pick<AgentDeliverable, "channel" | "to" | "subject" | "body">;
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
      operatorSaved: true,
      updatedAt: new Date().toISOString(),
    },
  });
  if (!result.exception) {
    throw new Error("Exception not found");
  }
  return { exception: result.exception, decision: result.decision };
}

export function redactInteractionNotes(interaction: Interaction): Interaction {
  return {
    ...interaction,
    summary: redactForbiddenPrivacyText(interaction.summary),
    lessonLearned: redactForbiddenPrivacyText(interaction.lessonLearned),
  };
}

export async function listInteractions(): Promise<Interaction[]> {
  return (await ready()).interactions.map(redactInteractionNotes);
}

export async function addInteraction(
  interaction: Interaction,
  submissionId?: string,
): Promise<Interaction> {
  const stored = redactInteractionNotes(interaction);
  return mutateNaplesListState((state) => {
    if (submissionId) {
      const seen = state.processedFollowUpSubmissions ?? [];
      if (seen.includes(submissionId)) return stored;
      state.processedFollowUpSubmissions = [submissionId, ...seen].slice(0, 500);
    }
    state.interactions.unshift(stored);
    return stored;
  });
}

export async function deleteInteraction(interactionId: string): Promise<boolean> {
  return mutateNaplesListState((state) => {
    const before = state.interactions.length;
    state.interactions = state.interactions.filter((row) => row.id !== interactionId);
    return state.interactions.length < before;
  });
}

export async function saveVendorOutreachDraft(
  vendorId: string,
  draft: VendorOutreachDraft,
): Promise<VendorOutreachDraft> {
  return mutateNaplesListState((state) => {
    state.vendorDrafts = { ...(state.vendorDrafts ?? {}), [vendorId]: draft };
    return draft;
  });
}

export async function updateStudioOpsSettings(
  patch: StudioOpsSettings,
): Promise<StudioOpsSettings> {
  return mutateNaplesListState((state) => {
    state.studioSettings = { ...(state.studioSettings ?? {}), ...patch };
    return state.studioSettings;
  });
}

export async function snoozeExceptionFollowUp(input: {
  exceptionId: string;
  snoozedUntil: string | null;
  complete?: boolean;
}): Promise<boolean> {
  return mutateNaplesListState((state) => {
    const exception = state.exceptions.find((row) => row.id === input.exceptionId);
    if (!exception) return false;
    if (input.complete) {
      exception.status = "deferred";
      exception.snoozedUntil = null;
      return true;
    }
    exception.snoozedUntil = input.snoozedUntil;
    return true;
  });
}

export async function updateInteractionFollowUp(input: {
  interactionId: string;
  submissionId?: string;
  nextStepDate?: string | null;
  followUpSnoozedUntil?: string | null;
  followUpCompletedAt?: string | null;
}): Promise<Interaction | null> {
  return mutateNaplesListState((state) => {
    if (input.submissionId) {
      const seen = state.processedFollowUpSubmissions ?? [];
      if (seen.includes(input.submissionId)) return null;
      state.processedFollowUpSubmissions = [input.submissionId, ...seen].slice(0, 500);
    }
    const interaction = state.interactions.find((row) => row.id === input.interactionId);
    if (!interaction) return null;
    if (input.nextStepDate !== undefined) interaction.nextStepDate = input.nextStepDate;
    if (input.followUpSnoozedUntil !== undefined) {
      interaction.followUpSnoozedUntil = input.followUpSnoozedUntil;
    }
    if (input.followUpCompletedAt !== undefined) {
      interaction.followUpCompletedAt = input.followUpCompletedAt;
    }
    return interaction;
  });
}

export function studioOpsSettings(state: StoreShape): StudioOpsSettings {
  return state.studioSettings ?? {};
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
  const decisions = state.decisions.filter((item) => item.exceptionType === type);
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

const LIVE_STRIPE_STATUSES = new Set(["active"]);
const PROCESSED_EVENT_LIMIT = 5000;

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function liveStripeSubscriptions(
  subscriptions: StripeSubscriptionRecord[],
): StripeSubscriptionRecord[] {
  // Headline MRR: active only (past_due is at-risk, reported separately).
  return subscriptions.filter((item) => LIVE_STRIPE_STATUSES.has(item.status));
}

function atRiskStripeSubscriptions(
  subscriptions: StripeSubscriptionRecord[],
): StripeSubscriptionRecord[] {
  return subscriptions.filter((item) => item.status === "past_due");
}

export async function listStripeSubscriptions(): Promise<StripeSubscriptionRecord[]> {
  return (await ready()).stripeSubscriptions;
}

export async function listStripePayments(): Promise<StripePaymentRecord[]> {
  return (await ready()).stripePayments;
}

export async function listStripeRefunds(): Promise<StripeRefundRecord[]> {
  return (await ready()).stripeRefunds;
}

export async function listStripeDisputes(): Promise<StripeDisputeRecord[]> {
  return (await ready()).stripeDisputes;
}

export async function addException(exception: ExceptionItem): Promise<ExceptionItem> {
  const state = await ready();
  const existing = state.exceptions.find((item) => item.id === exception.id);
  if (existing) return existing;
  const normalized = normalizeException(exception, state.vendors);
  state.exceptions.unshift(normalized);
  await persist(state);
  return normalized;
}

export async function removeStripeRefundsByIds(ids: string[]): Promise<number> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return 0;
  const state = await ready();
  const before = state.stripeRefunds.length;
  const drop = new Set(unique);
  state.stripeRefunds = state.stripeRefunds.filter((item) => !drop.has(item.id));
  const removed = before - state.stripeRefunds.length;
  if (removed > 0) await persist(state);
  return removed;
}

/**
 * Serialize Stripe ledger commits in-process so charge.refunded and
 * refund.created for the same charge cannot both read-then-write past each other.
 */
function enqueueStripeCommit<T>(run: () => Promise<T>): Promise<T> {
  const slot = storeSlot();
  const next = slot.commitTail.then(run, run);
  slot.commitTail = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export async function commitStripeProcessing(input: {
  eventId: string;
  subscription?: StripeSubscriptionRecord | null;
  payment?: StripePaymentRecord | null;
  refund?: StripeRefundRecord | null;
  removeRefundIds?: string[];
  dispute?: StripeDisputeRecord | null;
  vendorId?: string;
  vendorPatch?: Partial<Vendor>;
  exception?: ExceptionItem;
  skipVendorActivation?: boolean;
}): Promise<{ duplicate: boolean }> {
  return enqueueStripeCommit(async () => {
    const attempts = stripeCommitCasRetryEnabled ? 5 : 1;
    let lastError: unknown;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await commitStripeProcessingUnlocked(input);
      } catch (error) {
        lastError = error;
        if (!(error instanceof OpsStoreCompareAndSetConflictError)) throw error;
        if (!stripeCommitCasRetryEnabled || attempt === attempts - 1) throw error;
        // Reload so the refund re-check sees the other instance's write.
        dropLoadedSnapshot();
      }
    }
    throw lastError;
  });
}

async function commitStripeProcessingUnlocked(input: {
  eventId: string;
  subscription?: StripeSubscriptionRecord | null;
  payment?: StripePaymentRecord | null;
  refund?: StripeRefundRecord | null;
  removeRefundIds?: string[];
  dispute?: StripeDisputeRecord | null;
  vendorId?: string;
  vendorPatch?: Partial<Vendor>;
  exception?: ExceptionItem;
  skipVendorActivation?: boolean;
}): Promise<{ duplicate: boolean }> {
  const state = await ready();
  if (state.processedStripeEvents.includes(input.eventId)) {
    return { duplicate: true };
  }

  if (input.subscription) {
    const incoming = input.subscription;
    const index = state.stripeSubscriptions.findIndex((item) => item.id === incoming.id);
    if (index >= 0) {
      state.stripeSubscriptions[index] = {
        ...state.stripeSubscriptions[index],
        ...incoming,
      };
    } else {
      state.stripeSubscriptions.unshift(incoming);
    }
  }

  if (input.payment) {
    const incoming = input.payment;
    const index = state.stripePayments.findIndex((item) => item.id === incoming.id);
    if (index >= 0) {
      state.stripePayments[index] = { ...state.stripePayments[index], ...incoming };
    } else {
      state.stripePayments.unshift(incoming);
    }
  }

  if (input.removeRefundIds?.length) {
    const drop = new Set(input.removeRefundIds.filter(Boolean));
    state.stripeRefunds = state.stripeRefunds.filter((item) => !drop.has(item.id));
  }

  if (input.refund) {
    const incoming = input.refund;
    // Atomic charge-level dedupe: re-check the ledger under the commit queue so
    // a concurrent charge.refunded cannot insert a synthesized row after a real
    // re_ write (and a real write always drops any synthesized companion).
    if (isSynthesizedChargeRefundId(incoming.id)) {
      const gated =
        Boolean(incoming.chargeId) &&
        (await getStripeRefundGate().chargeHasRealRefund(incoming.chargeId!));
      if (
        gated ||
        hasRealRefundForCharge(
          state.stripeRefunds,
          incoming.chargeId,
          incoming.paymentIntentId,
        )
      ) {
        // Real refund already won. Skip the synthesized companion.
      } else {
        const index = state.stripeRefunds.findIndex((item) => item.id === incoming.id);
        if (index >= 0) {
          state.stripeRefunds[index] = {
            ...state.stripeRefunds[index],
            ...incoming,
          };
        } else {
          state.stripeRefunds.unshift(incoming);
        }
      }
    } else {
      await getStripeRefundGate().claimRealRefund(incoming.id, incoming.chargeId);
      if (afterClaimRealRefundHook) await afterClaimRealRefundHook();
      const dropSynth = new Set(
        synthesizedRefundIdsForCharge(state.stripeRefunds, incoming.chargeId),
      );
      if (dropSynth.size) {
        state.stripeRefunds = state.stripeRefunds.filter(
          (item) => !dropSynth.has(item.id),
        );
      }
      const index = state.stripeRefunds.findIndex((item) => item.id === incoming.id);
      if (index >= 0) {
        state.stripeRefunds[index] = { ...state.stripeRefunds[index], ...incoming };
      } else {
        state.stripeRefunds.unshift(incoming);
      }
    }
  }

  if (input.dispute) {
    const incoming = input.dispute;
    const index = state.stripeDisputes.findIndex((item) => item.id === incoming.id);
    if (index >= 0) {
      state.stripeDisputes[index] = { ...state.stripeDisputes[index], ...incoming };
    } else {
      state.stripeDisputes.unshift(incoming);
    }
  }

  if (input.vendorId && input.vendorPatch && !input.skipVendorActivation) {
    const vendor = state.vendors.find((item) => item.id === input.vendorId);
    if (vendor) {
      Object.assign(vendor, input.vendorPatch, {
        id: vendor.id,
        slug: vendor.slug,
      });
    }
  }

  if (input.exception) {
    const existingIndex = state.exceptions.findIndex(
      (item) => item.id === input.exception?.id,
    );
    if (existingIndex >= 0) {
      state.exceptions[existingIndex] = normalizeException(
        {
          ...state.exceptions[existingIndex],
          ...input.exception,
        },
        state.vendors,
      );
    } else {
      state.exceptions.unshift(
        normalizeException(input.exception, state.vendors),
      );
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
  const payments = state.stripePayments;
  const live = liveStripeSubscriptions(stripeLedger);
  const atRisk = atRiskStripeSubscriptions(stripeLedger);
  // After cutover: Stripe subscription ledger is the MRR source. Empty means $0
  // even when vendor.mrr fields still hold legacy values. One-time payments never
  // contribute to MRR.
  const mrr = roundMoney(live.reduce((sum, item) => sum + item.monthlyAmount, 0));
  const atRiskMrr = roundMoney(
    atRisk.reduce((sum, item) => sum + item.monthlyAmount, 0),
  );
  const payingAccounts = new Set(
    live.map((item) => item.customerId || item.vendorId || item.id),
  ).size;
  const oneTimeGrossCents = payments.reduce((sum, item) => sum + item.amountCents, 0);
  // Prefer per-payment refunded amounts (already cumulative). Fall back to a
  // charge-deduped refund ledger so Studio never double-counts a synthesized
  // charge-refunded row alongside a real re_ row for the same charge.
  const paymentRefundedCents = payments.reduce(
    (sum, item) => sum + item.amountRefundedCents,
    0,
  );
  const ledgerRefundedCents = sumRefundCentsDedupeByCharge(state.stripeRefunds);
  const oneTimeRefundedCents =
    paymentRefundedCents > 0 ? paymentRefundedCents : ledgerRefundedCents;
  return {
    mrr,
    atRiskMrr,
    payingAccounts,
    oneTimeGross: roundMoney(oneTimeGrossCents / 100),
    oneTimeRefunded: roundMoney(oneTimeRefundedCents / 100),
    oneTimeNet: roundMoney((oneTimeGrossCents - oneTimeRefundedCents) / 100),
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
    stripePaymentCount: payments.length,
  };
}

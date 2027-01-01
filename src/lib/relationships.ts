import {
  allowSeedOnMissing,
  assertStorageWritable,
  blobTokenPresent,
  compareAndSetPrivateBlobText,
  getStorageAvailability,
  invalidateBlobTextCache,
  markStorageUnavailable,
  readPrivateBlobText,
  shouldRetryUnavailableBlobRead,
  throwIfUnavailable,
  StorageUnavailableError,
} from "@/lib/blob-access";
import { redactForbiddenPrivacyText } from "@/lib/privacy-hash";
import {
  addCalendarDays,
  isCalendarDate,
  todayIso,
} from "@/lib/studio-dates";

export const RELATIONSHIPS_BLOB_PATH = "ops/relationships.json";

export const RELATIONSHIP_ROLES = [
  "Founder / Owner",
  "HOA / CAM",
  "Sponsor",
  "Local Connector",
] as const;

export const RELATIONSHIP_WARMTH = [
  "Cold",
  "Warm",
  "Active",
  "Inner Circle",
] as const;

export type RelationshipRole = (typeof RELATIONSHIP_ROLES)[number];
export type RelationshipWarmth = (typeof RELATIONSHIP_WARMTH)[number];

export type RelationshipContact = {
  id: string;
  name: string;
  org: string;
  role: RelationshipRole;
  phone?: string;
  email?: string;
  warmth: RelationshipWarmth;
  lastTouchDate?: string;
  lastNote: string;
  nextFollowUpDate?: string;
  createdAt: string;
  updatedAt: string;
};

export type RelationshipsState = {
  contacts: RelationshipContact[];
  seeded: boolean;
};

export type RelationshipKpiId =
  | "all"
  | "overdue"
  | "inner-active"
  | "warm"
  | "hoa-cam";

export const RELATIONSHIP_KPI_IDS: RelationshipKpiId[] = [
  "all",
  "overdue",
  "inner-active",
  "warm",
  "hoa-cam",
];

export const RELATIONSHIP_KPI_LABELS: Record<RelationshipKpiId, string> = {
  all: "All",
  overdue: "Overdue Follow-Ups",
  "inner-active": "Inner Circle / Active",
  warm: "Warm",
  "hoa-cam": "HOA / CAM",
};

export const RELATIONSHIP_KPI_PROVENANCE = {
  kind: "Observed" as const,
  title: "Observed directly from live Studio records.",
};

const SEED_STAMP = "2026-12-28T12:00:00.000Z";

const RELATIONSHIPS_CAS_ATTEMPTS = 5;

const globalRelationships = globalThis as typeof globalThis & {
  __naplesRelationships?: RelationshipsState;
  /** Revision loaded with the current snapshot. Persist CAS uses this, not a fresh read. */
  __naplesRelationshipsRevision?: string;
};

export class RelationshipsCompareAndSetConflictError extends Error {
  readonly status = 409;
  constructor() {
    super("Relationships storage revision conflict");
    this.name = "RelationshipsCompareAndSetConflictError";
  }
}

function blobEnabled(): boolean {
  return blobTokenPresent();
}

export function isRelationshipRole(value: string): value is RelationshipRole {
  return (RELATIONSHIP_ROLES as readonly string[]).includes(value);
}

export function isRelationshipWarmth(value: string): value is RelationshipWarmth {
  return (RELATIONSHIP_WARMTH as readonly string[]).includes(value);
}

export function isRelationshipKpiId(value: string): value is RelationshipKpiId {
  return (RELATIONSHIP_KPI_IDS as string[]).includes(value);
}

export function isIsoDate(value: string | undefined | null): value is string {
  return isCalendarDate(value);
}

export function todayIsoDate(now = new Date()): string {
  return todayIso(now);
}

export function addDaysIso(isoDate: string, days: number): string {
  return addCalendarDays(isoDate, days);
}

export function oneLineNote(value: string): string {
  return redactForbiddenPrivacyText(value).replace(/\s+/g, " ").trim().slice(0, 240);
}

function redactRelationshipContact(
  contact: RelationshipContact,
): RelationshipContact {
  return { ...contact, lastNote: oneLineNote(contact.lastNote) };
}

export function seedRelationshipContacts(): RelationshipContact[] {
  return [
    {
      id: "rel-juan-delacruz",
      name: "Juan Delacruz",
      org: "Grace Electric of SWFL",
      role: "Founder / Owner",
      phone: "239-707-7915",
      email: "",
      warmth: "Warm",
      lastNote: "Trusted personal electrician; FL license EC13012808",
      createdAt: SEED_STAMP,
      updatedAt: SEED_STAMP,
    },
    {
      id: "rel-absolute-air-duct-cleaning",
      name: "Absolute Air Duct Cleaning",
      org: "Absolute Air Duct Cleaning",
      role: "Founder / Owner",
      phone: "239-688-3700",
      email: "",
      warmth: "Warm",
      lastNote: "Trusted personal air duct pro; founding pitch drafted",
      createdAt: SEED_STAMP,
      updatedAt: SEED_STAMP,
    },
    {
      id: "rel-terra-garden-solutions",
      name: "Terra Garden Solutions",
      org: "Terra Garden Solutions",
      role: "Founder / Owner",
      phone: "239-529-6305",
      email: "",
      warmth: "Warm",
      lastNote: "Trusted personal lawn/turf pro; terragardensolutions.com",
      createdAt: SEED_STAMP,
      updatedAt: SEED_STAMP,
    },
    {
      id: "rel-aztec-plumbing-drains",
      name: "Aztec Plumbing & Drains",
      org: "Aztec Plumbing & Drains",
      role: "Founder / Owner",
      phone: "(239) 309-1373",
      email: "",
      warmth: "Warm",
      lastNote: "Patrick personally used and liked Aztec Plumbing at his Naples home.",
      nextFollowUpDate: "2027-01-15",
      createdAt: SEED_STAMP,
      updatedAt: SEED_STAMP,
    },
    {
      id: "rel-cruz-drywall-stucco-corp",
      name: "Fredy Cruz Lopez",
      org: "Cruz Drywall Stucco Corp.",
      role: "Founder / Owner",
      phone: "(239) 290-1661",
      email: "",
      warmth: "Warm",
      lastNote:
        "Patrick personally hired Fredy Cruz Lopez at his Naples home to repair flaking exterior stucco and interior trim work at a very good price; strong generalist for multiple home tasks.",
      nextFollowUpDate: "2027-01-15",
      createdAt: SEED_STAMP,
      updatedAt: SEED_STAMP,
    },
  ];
}

export function emptyRelationshipsState(): RelationshipsState {
  return { contacts: [], seeded: false };
}

export function seededRelationshipsState(): RelationshipsState {
  return { contacts: seedRelationshipContacts(), seeded: true };
}

export function normalizeRelationshipContact(
  raw: Partial<RelationshipContact> | null | undefined,
): RelationshipContact | null {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name ?? "").trim();
  const org = String(raw.org ?? "").trim();
  const role = String(raw.role ?? "");
  const warmth = String(raw.warmth ?? "");
  if (!name || !org || !isRelationshipRole(role) || !isRelationshipWarmth(warmth)) {
    return null;
  }
  const createdAt =
    typeof raw.createdAt === "string" && raw.createdAt
      ? raw.createdAt
      : new Date().toISOString();
  const updatedAt =
    typeof raw.updatedAt === "string" && raw.updatedAt ? raw.updatedAt : createdAt;
  const contact: RelationshipContact = {
    id: String(raw.id ?? "").trim() || `rel-${Date.now()}`,
    name,
    org,
    role,
    warmth,
    lastNote: oneLineNote(String(raw.lastNote ?? "")),
    createdAt,
    updatedAt,
  };
  const phone = String(raw.phone ?? "").trim();
  const email = String(raw.email ?? "").trim();
  if (phone) contact.phone = phone;
  if (email) contact.email = email;
  if (isIsoDate(raw.lastTouchDate)) contact.lastTouchDate = raw.lastTouchDate;
  if (isIsoDate(raw.nextFollowUpDate)) contact.nextFollowUpDate = raw.nextFollowUpDate;
  return contact;
}

export function parseRelationshipsState(raw: unknown): RelationshipsState {
  if (!raw || typeof raw !== "object") return emptyRelationshipsState();
  const record = raw as { contacts?: unknown; seeded?: unknown };
  const contacts = Array.isArray(record.contacts)
    ? record.contacts
        .map((item) => normalizeRelationshipContact(item as Partial<RelationshipContact>))
        .filter((item): item is RelationshipContact => Boolean(item))
    : [];
  return {
    contacts,
    seeded: record.seeded === true || contacts.length > 0,
  };
}

export function mergeSeedRelationshipContacts(
  contacts: RelationshipContact[],
): RelationshipContact[] {
  const seenIds = new Set(contacts.map((contact) => contact.id));
  const seenKeys = new Set(
    contacts.map((contact) =>
      `${contact.org.trim().toLowerCase()}::${contact.name.trim().toLowerCase()}`,
    ),
  );
  const missing = seedRelationshipContacts().filter((seed) => {
    if (seenIds.has(seed.id)) return false;
    const key = `${seed.org.trim().toLowerCase()}::${seed.name.trim().toLowerCase()}`;
    return !seenKeys.has(key);
  });
  return missing.length ? [...contacts, ...missing] : contacts;
}

export function ensureSeededRelationships(
  state: RelationshipsState,
): RelationshipsState {
  if (!state.seeded && state.contacts.length === 0) {
    return seededRelationshipsState();
  }
  const contacts = mergeSeedRelationshipContacts(state.contacts);
  return { contacts, seeded: true };
}

export function isOverdueFollowUp(
  contact: RelationshipContact,
  today = todayIsoDate(),
): boolean {
  return Boolean(contact.nextFollowUpDate && contact.nextFollowUpDate < today);
}

export function filterRelationshipsByKpi(
  contacts: RelationshipContact[],
  kpi: RelationshipKpiId,
  today = todayIsoDate(),
): RelationshipContact[] {
  if (kpi === "overdue") {
    return contacts.filter((contact) => isOverdueFollowUp(contact, today));
  }
  if (kpi === "inner-active") {
    return contacts.filter(
      (contact) => contact.warmth === "Inner Circle" || contact.warmth === "Active",
    );
  }
  if (kpi === "warm") {
    return contacts.filter((contact) => contact.warmth === "Warm");
  }
  if (kpi === "hoa-cam") {
    return contacts.filter((contact) => contact.role === "HOA / CAM");
  }
  return contacts;
}

export function relationshipKpiCounts(
  contacts: RelationshipContact[],
  today = todayIsoDate(),
): Record<RelationshipKpiId, number> {
  return {
    all: contacts.length,
    overdue: filterRelationshipsByKpi(contacts, "overdue", today).length,
    "inner-active": filterRelationshipsByKpi(contacts, "inner-active", today).length,
    warm: filterRelationshipsByKpi(contacts, "warm", today).length,
    "hoa-cam": filterRelationshipsByKpi(contacts, "hoa-cam", today).length,
  };
}

function followUpBucket(
  contact: RelationshipContact,
  today: string,
): 0 | 1 | 2 {
  if (!contact.nextFollowUpDate) return 2;
  if (contact.nextFollowUpDate < today) return 0;
  return 1;
}

export function sortRelationships(
  contacts: RelationshipContact[],
  today = todayIsoDate(),
): RelationshipContact[] {
  return [...contacts].sort((left, right) => {
    const leftBucket = followUpBucket(left, today);
    const rightBucket = followUpBucket(right, today);
    if (leftBucket !== rightBucket) return leftBucket - rightBucket;
    if (leftBucket === 2) return left.name.localeCompare(right.name);
    const leftDate = left.nextFollowUpDate ?? "";
    const rightDate = right.nextFollowUpDate ?? "";
    if (leftDate !== rightDate) return leftDate.localeCompare(rightDate);
    return left.name.localeCompare(right.name);
  });
}

export function applyRelationshipView(
  contacts: RelationshipContact[],
  kpi: RelationshipKpiId,
  today = todayIsoDate(),
): RelationshipContact[] {
  return sortRelationships(filterRelationshipsByKpi(contacts, kpi, today), today);
}

export function relationshipHeyDraft(contact: RelationshipContact): {
  from: string;
  account: string;
  to: string;
  subject: string;
  body: string;
} {
  const greeting = contact.name.trim() || "there";
  const org = contact.org.trim();
  const subject = org
    ? `Checking in with ${org}`
    : `Checking in with ${greeting}`;
  const note = oneLineNote(contact.lastNote);
  const body = [
    `Hi ${greeting},`,
    "",
    note ? `Last note: ${note}` : "Checking in from Naples List.",
    "",
    "Patrick",
    "Naples List",
  ].join("\n");
  return {
    from: "patrick@napleslist.com",
    account: "920196",
    to: contact.email?.trim() ?? "",
    subject,
    body,
  };
}

export function relationshipsVisibleCopy(): string {
  const seed = seedRelationshipContacts();
  const drafts = seed.map((contact) => {
    const draft = relationshipHeyDraft(contact);
    return `${draft.subject} ${draft.body} ${draft.from} ${draft.account}`;
  });
  return [
    ...Object.values(RELATIONSHIP_KPI_LABELS),
    RELATIONSHIP_KPI_PROVENANCE.kind,
    RELATIONSHIP_KPI_PROVENANCE.title,
    ...RELATIONSHIP_ROLES,
    ...RELATIONSHIP_WARMTH,
    ...seed.flatMap((contact) => [
      contact.name,
      contact.org,
      contact.role,
      contact.phone ?? "",
      contact.lastNote,
      contact.warmth,
    ]),
    ...drafts,
    "Add Contact",
    "Log Touch",
    "Draft in HEY",
    "Nudge / Follow-Up",
    "Save Contact",
    "Save Touch",
    "Save to HEY Drafts",
  ].join("\n");
}

async function readBlobState(): Promise<{
  state: RelationshipsState;
  revision: string;
} | null> {
  const outcome = await readPrivateBlobText(RELATIONSHIPS_BLOB_PATH, {
    bypassCache: true,
  });
  throwIfUnavailable(outcome);
  if (outcome.kind === "missing") return null;
  if (!outcome.text.trim()) return null;
  return {
    state: parseRelationshipsState(JSON.parse(outcome.text) as unknown),
    revision: outcome.revision,
  };
}

function rememberLoadedState(
  state: RelationshipsState,
  revision: string,
): RelationshipsState {
  globalRelationships.__naplesRelationships = state;
  globalRelationships.__naplesRelationshipsRevision = revision;
  return state;
}

function dropLoadedSnapshot(): void {
  globalRelationships.__naplesRelationships = undefined;
  globalRelationships.__naplesRelationshipsRevision = undefined;
  invalidateBlobTextCache(RELATIONSHIPS_BLOB_PATH);
}

async function writeBlobState(state: RelationshipsState): Promise<void> {
  assertStorageWritable();
  const expected = globalRelationships.__naplesRelationshipsRevision ?? "";
  const cas = await compareAndSetPrivateBlobText(
    RELATIONSHIPS_BLOB_PATH,
    expected,
    JSON.stringify(state),
  );
  if (cas.kind === "conflict") {
    throw new RelationshipsCompareAndSetConflictError();
  }
  globalRelationships.__naplesRelationshipsRevision = cas.revision;
  invalidateBlobTextCache(RELATIONSHIPS_BLOB_PATH);
}

function memoryState(): RelationshipsState {
  if (!globalRelationships.__naplesRelationships) {
    globalRelationships.__naplesRelationships = seededRelationshipsState();
  } else {
    globalRelationships.__naplesRelationships = ensureSeededRelationships(
      globalRelationships.__naplesRelationships,
    );
  }
  return globalRelationships.__naplesRelationships;
}

async function persist(state: RelationshipsState): Promise<RelationshipsState> {
  if (blobEnabled()) assertStorageWritable();
  globalRelationships.__naplesRelationships = state;
  if (blobEnabled()) {
    await writeBlobState(state);
  }
  return state;
}

async function ready(): Promise<RelationshipsState> {
  if (!blobEnabled()) {
    return memoryState();
  }
  if (
    !getStorageAvailability().available &&
    !shouldRetryUnavailableBlobRead()
  ) {
    dropLoadedSnapshot();
    const availability = getStorageAvailability();
    throw new StorageUnavailableError(
      availability.lastErrorClass ?? "unavailable",
    );
  }

  const remote = await readBlobState();
  if (remote) {
    // Apply seed merge in memory only. Never write-on-read.
    const seeded = ensureSeededRelationships(remote.state);
    return rememberLoadedState(seeded, remote.revision);
  }

  if (!allowSeedOnMissing()) {
    dropLoadedSnapshot();
    markStorageUnavailable("missing-key");
    throw new StorageUnavailableError("missing-key");
  }

  const seeded = seededRelationshipsState();
  rememberLoadedState(seeded, "");
  try {
    await writeBlobState(seeded);
    return seeded;
  } catch (error) {
    if (!(error instanceof RelationshipsCompareAndSetConflictError)) throw error;
    dropLoadedSnapshot();
    const raced = await readBlobState();
    if (!raced) throw error;
    const hydrated = ensureSeededRelationships(raced.state);
    return rememberLoadedState(hydrated, raced.revision);
  }
}

async function mutateRelationships<T>(
  apply: (state: RelationshipsState) => T,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < RELATIONSHIPS_CAS_ATTEMPTS; attempt += 1) {
    try {
      const state = await ready();
      const output = apply(state);
      if (output === undefined) return output;
      await persist(state);
      return output;
    } catch (error) {
      lastError = error;
      if (!(error instanceof RelationshipsCompareAndSetConflictError)) {
        throw error;
      }
      dropLoadedSnapshot();
      if (attempt === RELATIONSHIPS_CAS_ATTEMPTS - 1) throw error;
    }
  }
  throw lastError;
}

export function resetRelationshipsMemoryForTests(): void {
  dropLoadedSnapshot();
}

/** Test seam: plant a stored note without running the write sanitizer. */
export function plantRelationshipNoteForTests(id: string, lastNote: string): void {
  const state = globalRelationships.__naplesRelationships;
  const contact = state?.contacts.find((item) => item.id === id);
  if (!contact) throw new Error("Relationship not found");
  contact.lastNote = lastNote;
}

export async function listRelationships(
  today = todayIsoDate(),
): Promise<RelationshipContact[]> {
  return sortRelationships((await ready()).contacts, today).map(
    redactRelationshipContact,
  );
}

export async function getRelationship(
  id: string,
): Promise<RelationshipContact | undefined> {
  const contact = (await ready()).contacts.find((item) => item.id === id);
  return contact ? redactRelationshipContact(contact) : undefined;
}

export async function addRelationship(
  input: Partial<RelationshipContact>,
): Promise<RelationshipContact> {
  const now = new Date().toISOString();
  const contact = normalizeRelationshipContact({
    ...input,
    id: input.id?.trim() || `rel-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: now,
    updatedAt: now,
  });
  if (!contact) {
    throw new Error("Invalid contact");
  }
  return mutateRelationships((state) => {
    state.contacts.push(contact);
    state.seeded = true;
    return contact;
  });
}

export async function updateRelationship(
  id: string,
  patch: Partial<RelationshipContact>,
): Promise<RelationshipContact | undefined> {
  return mutateRelationships((state) => {
    const index = state.contacts.findIndex((contact) => contact.id === id);
    if (index < 0) return undefined;
    const current = state.contacts[index];
    const definedPatch = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    ) as Partial<RelationshipContact>;
    const next = normalizeRelationshipContact({
      ...current,
      ...definedPatch,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
      phone: definedPatch.phone !== undefined ? definedPatch.phone : current.phone,
      email: definedPatch.email !== undefined ? definedPatch.email : current.email,
      lastTouchDate:
        definedPatch.lastTouchDate !== undefined
          ? definedPatch.lastTouchDate
          : current.lastTouchDate,
      nextFollowUpDate:
        definedPatch.nextFollowUpDate !== undefined
          ? definedPatch.nextFollowUpDate
          : current.nextFollowUpDate,
    });
    if (!next) {
      throw new Error("Invalid contact");
    }
    if (patch.phone !== undefined && !String(patch.phone).trim()) {
      delete next.phone;
    }
    if (patch.email !== undefined && !String(patch.email).trim()) {
      delete next.email;
    }
    if (patch.lastTouchDate !== undefined && !isIsoDate(patch.lastTouchDate)) {
      delete next.lastTouchDate;
    }
    if (patch.nextFollowUpDate !== undefined && !isIsoDate(patch.nextFollowUpDate)) {
      delete next.nextFollowUpDate;
    }
    state.contacts[index] = next;
    return next;
  });
}

export async function logRelationshipTouch(input: {
  id: string;
  lastNote: string;
  nextFollowUpDate?: string | null;
  today?: string;
}): Promise<RelationshipContact | undefined> {
  const today = input.today ?? todayIsoDate();
  const patch: Partial<RelationshipContact> = {
    lastTouchDate: today,
    lastNote: oneLineNote(input.lastNote),
  };
  if (input.nextFollowUpDate !== undefined) {
    patch.nextFollowUpDate = input.nextFollowUpDate ?? "";
  }
  return updateRelationship(input.id, patch);
}

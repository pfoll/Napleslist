import {
  readPrivateBlobTexts,
  throwIfUnavailable,
  type BlobReadOutcome,
} from "@/lib/blob-access";
import {
  oneLineNote,
  RELATIONSHIPS_BLOB_PATH,
} from "@/lib/relationships";
import { redactForbiddenPrivacyText } from "@/lib/privacy-hash";
import {
  parseVendorDecisionMakersPayload,
  VENDOR_DECISION_MAKERS_BLOB_PATH,
  type VendorDecisionMakersState,
} from "@/lib/vendor-decision-makers";
import { BLOB_PATH } from "@/lib/store";
import type { RelationshipsState } from "@/lib/relationships";
import type {
  Application,
  DecisionRecord,
  ExceptionItem,
  Interaction,
  StudioOpsSettings,
  StripeDisputeRecord,
  StripePaymentRecord,
  StripeSubscriptionRecord,
  Vendor,
} from "@/lib/types";

export type StudioBatchState = {
  vendors?: Vendor[];
  applications?: Application[];
  exceptions?: ExceptionItem[];
  decisions?: DecisionRecord[];
  interactions?: Interaction[];
  stripePayments?: StripePaymentRecord[];
  stripeDisputes?: StripeDisputeRecord[];
  stripeSubscriptions?: StripeSubscriptionRecord[];
  studioSettings?: StudioOpsSettings;
  processedFollowUpSubmissions?: string[];
};

export const STUDIO_TODAY_BLOB_KEYS = [
  BLOB_PATH,
  VENDOR_DECISION_MAKERS_BLOB_PATH,
  RELATIONSHIPS_BLOB_PATH,
] as const;

function parseState(text: string): StudioBatchState {
  const state = JSON.parse(text) as StudioBatchState;
  if (!Array.isArray(state.interactions)) return state;
  return {
    ...state,
    interactions: state.interactions.map((interaction) => ({
      ...interaction,
      summary: redactForbiddenPrivacyText(interaction.summary ?? ""),
      lessonLearned: redactForbiddenPrivacyText(interaction.lessonLearned ?? ""),
    })),
  };
}

function parseRelationships(text: string): RelationshipsState {
  const raw = JSON.parse(text) as Partial<RelationshipsState>;
  const contacts = Array.isArray(raw.contacts) ? raw.contacts : [];
  return {
    contacts: contacts.map((contact) => ({
      ...contact,
      lastNote: oneLineNote(contact.lastNote ?? ""),
    })),
    seeded: Boolean(raw.seeded),
  };
}

export type StudioTodayBatch = {
  state: StudioBatchState | null;
  decisionMakers: VendorDecisionMakersState | null;
  relationships: RelationshipsState | null;
};

function textFrom(outcome: BlobReadOutcome | undefined): string | null {
  if (!outcome) return null;
  throwIfUnavailable(outcome);
  if (outcome.kind !== "ok") return null;
  return outcome.text;
}

/** One batched MGET for Today / Pipeline cold loads (≤3 logical keys). */
export async function loadStudioTodayBatch(
  options?: { bypassCache?: boolean },
): Promise<StudioTodayBatch> {
  const map = await readPrivateBlobTexts([...STUDIO_TODAY_BLOB_KEYS], options);
  const stateText = textFrom(map.get(BLOB_PATH));
  const dmText = textFrom(map.get(VENDOR_DECISION_MAKERS_BLOB_PATH));
  const relText = textFrom(map.get(RELATIONSHIPS_BLOB_PATH));

  return {
    state: stateText ? parseState(stateText) : null,
    decisionMakers: dmText
      ? parseVendorDecisionMakersPayload(JSON.parse(dmText) as unknown)
      : null,
    relationships: relText ? parseRelationships(relText) : null,
  };
}
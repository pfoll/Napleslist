import {
  SMS_MAX_SEGMENTS,
  buildChannelDraft,
  countSmsSegments,
  decisionMakerFromVendor,
  isPhoneLike,
  isValidEmail,
  normalizeOutreachChannel,
  type ChannelDraftOptions,
  type DecisionMakerCardModel,
  type OutreachChannel,
} from "@/lib/outreach-channel";
import {
  decisionMakerCardFromRecord,
  resolveOutreachChannel,
  type VendorDecisionMakerRecord,
} from "@/lib/vendor-decision-makers";
import type { ExceptionItem, Vendor } from "@/lib/types";

export type SavedOutreachDraft = {
  channel?: string | null;
  to?: string | null;
  subject?: string | null;
  body?: string | null;
  heyDraftUrl?: string | null;
  heyDraftId?: string | null;
  /** True when Patrick explicitly saved (Save Edits, Approve SMS, or HEY Drafts). */
  operatorSaved?: boolean | null;
  updatedAt?: string | null;
  /** Fallback mailbox from another draft of the same vendor. */
  knownEmail?: string | null;
};

/** The slice of an exception both drawers need to pick the same draft. */
export type OutreachDraftSource = Pick<
  ExceptionItem,
  "id" | "entityId" | "agentStatus" | "agentSummary" | "deliverable"
>;

export type SeededDrawerOutreach = {
  channel: OutreachChannel;
  to: string;
  subject: string;
  body: string;
  /** True when the seed kept an operator/agent-saved draft instead of the resolver default. */
  keptSavedDraft: boolean;
  /** True when an over-limit SMS body was replaced with the short template. */
  replacedOverLimitSms: boolean;
};

/** One result that drives the contact card and the composer in both drawers. */
export type ResolvedDrawerOutreach = SeededDrawerOutreach & {
  card: DecisionMakerCardModel;
  channelLabel: string;
  draftOptions: ChannelDraftOptions;
  heyDraftUrl: string | null;
};

export const OUTREACH_CHANNEL_LABELS: Record<OutreachChannel, string> = {
  email: "Email",
  sms: "Quo SMS",
  call: "Quo Call",
};

export function savedDraftChannelLabel(channel: OutreachChannel): string {
  return `Saved draft · ${OUTREACH_CHANNEL_LABELS[channel]}`;
}

/**
 * Operator-saved drafts only: explicit Save Edits / Approve SMS / HEY Drafts.
 * Auto-generated agent bodies must not count, or Focus keeps a stale SMS while
 * Vendors follows the resolver.
 */
export function isOperatorSavedDraft(
  draft?: SavedOutreachDraft | null,
): boolean {
  if (!draft) return false;
  if (draft.operatorSaved === true) return true;
  if (String(draft.heyDraftUrl ?? "").trim()) return true;
  if (String(draft.heyDraftId ?? "").trim()) return true;
  return false;
}

export function draftEmailFromSaved(
  draft?: SavedOutreachDraft | null,
): string | null {
  if (isValidEmail(draft?.to)) return String(draft!.to).trim();
  return isValidEmail(draft?.knownEmail) ? String(draft!.knownEmail).trim() : null;
}

function draftUpdatedAtMs(draft: SavedOutreachDraft | null | undefined): number {
  const raw = String(draft?.updatedAt ?? "").trim();
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Records saved before the operatorSaved flag existed are only marked by the
 * agent state Studio shows as "Saved in HEY Drafts", or by the save summary.
 */
function hasLegacySaveMarker(source: OutreachDraftSource): boolean {
  if (!String(source.deliverable?.body ?? "").trim()) return false;
  return (
    source.agentStatus === "completed" ||
    source.agentStatus === "saving_draft" ||
    source.agentSummary === "Draft edits saved in Studio" ||
    source.agentSummary === "Saving draft to HEY"
  );
}

/** Compact draft records, for exceptions a page does not otherwise receive. */
export function outreachDraftSources(exceptions: ExceptionItem[]): OutreachDraftSource[] {
  return exceptions
    .filter((exception) => Boolean(exception.deliverable))
    .map(({ id, entityId, agentStatus, agentSummary, deliverable }) => ({
      id,
      entityId,
      agentStatus: agentStatus ?? "idle",
      agentSummary: agentSummary ?? "",
      deliverable,
    }));
}

function isRelated(vendor: Pick<Vendor, "id" | "slug">, source: OutreachDraftSource) {
  if (source.entityId === vendor.id) return true;
  const id = String(source.id ?? "");
  const stableId = `ex-founding-${vendor.slug}`;
  return (
    id === stableId ||
    (id.startsWith(`${stableId}-`) && /^\d+$/.test(id.slice(stableId.length + 1)))
  );
}

/**
 * Pick the single outreach draft both drawers read for a vendor.
 * Prefer the newest operator-saved deliverable; otherwise the newest auto draft.
 * Auto content never overrides the resolver; it only contributes its email.
 */
export function pickVendorOutreachDraft(
  vendor: Pick<Vendor, "id" | "slug">,
  exceptions: OutreachDraftSource[],
): SavedOutreachDraft | null {
  const drafts = exceptions
    .filter((source) => source.deliverable && isRelated(vendor, source))
    .map((source) => {
      const item = source.deliverable!;
      const draft: SavedOutreachDraft = {
        channel: item.channel,
        to: item.to,
        subject: item.subject,
        body: item.body,
        heyDraftUrl: item.heyDraftUrl ?? null,
        heyDraftId: item.heyDraftId ?? null,
        operatorSaved: isOperatorSavedDraft(item) || hasLegacySaveMarker(source),
        updatedAt: item.updatedAt ?? null,
      };
      return { id: String(source.id ?? ""), draft };
    })
    // Id tie-break keeps the pick stable when Focus re-sorts its queue.
    .sort(
      (left, right) =>
        draftUpdatedAtMs(right.draft) - draftUpdatedAtMs(left.draft) ||
        (left.id < right.id ? -1 : left.id > right.id ? 1 : 0),
    )
    .map(({ draft }) => draft);

  const picked = drafts.find((draft) => isOperatorSavedDraft(draft)) ?? drafts[0];
  if (!picked) return null;
  const knownEmail =
    drafts.map((draft) => draftEmailFromSaved(draft)).find(Boolean) ?? null;
  return { ...picked, knownEmail };
}

/**
 * Shared Focus + Vendors drawer seed.
 *
 * - No operator-saved draft → resolver default channel + generated body.
 *   Auto-generated ops-state drafts never override the channel; their `to`
 *   email still feeds the resolver via draftEmail.
 * - Operator-saved draft → keep channel/to/subject/body on purpose.
 * - Over-limit saved SMS (>2 segments) → keep SMS channel, swap in short template.
 */
export function seedDrawerOutreach(input: {
  vendor: Vendor;
  decisionMaker?: VendorDecisionMakerRecord | null;
  savedDraft?: SavedOutreachDraft | null;
}): SeededDrawerOutreach {
  const { channel, to, subject, body, keptSavedDraft, replacedOverLimitSms } =
    resolveDrawerOutreach(input);
  return { channel, to, subject, body, keptSavedDraft, replacedOverLimitSms };
}

export function resolveDrawerOutreach({
  vendor,
  decisionMaker = null,
  savedDraft = null,
  smsApproved,
}: {
  vendor: Vendor;
  decisionMaker?: VendorDecisionMakerRecord | null;
  savedDraft?: SavedOutreachDraft | null;
  smsApproved?: boolean;
}): ResolvedDrawerOutreach {
  const draftEmail = draftEmailFromSaved(savedDraft);
  const resolved = resolveOutreachChannel(vendor, decisionMaker, {
    draftEmail,
    smsApproved,
  });
  const email = resolved.directEmail ?? resolved.officeEmail;
  const draftOptions: ChannelDraftOptions = {
    greetFirstName: resolved.greetingName,
    toEmail: email,
    phoneOverride: resolved.phone,
  };

  let seed: SeededDrawerOutreach;
  if (!isOperatorSavedDraft(savedDraft)) {
    const draft = buildChannelDraft(resolved.channel, vendor, draftOptions);
    seed = {
      channel: resolved.channel,
      to: resolved.target || draft.to,
      subject: draft.subject,
      body: draft.body,
      keptSavedDraft: false,
      replacedOverLimitSms: false,
    };
  } else {
    const channel = normalizeOutreachChannel(savedDraft?.channel, savedDraft?.to);
    let to = String(savedDraft?.to ?? "").trim();
    let subject = channel === "email" ? String(savedDraft?.subject ?? "") : "";
    let body = String(savedDraft?.body ?? "");
    const replacedOverLimitSms =
      channel === "sms" && countSmsSegments(body).segments > SMS_MAX_SEGMENTS;

    if (replacedOverLimitSms || !body.trim()) {
      const fallback = buildChannelDraft(channel, vendor, draftOptions);
      body = fallback.body;
      subject = subject || fallback.subject;
    }
    if (channel === "email" ? isPhoneLike(to) : isValidEmail(to)) to = "";
    if (!to) to = (channel === "email" ? email : resolved.phone) ?? "";

    seed = { channel, to, subject, body, keptSavedDraft: true, replacedOverLimitSms };
  }

  const base = decisionMaker
    ? decisionMakerCardFromRecord(decisionMaker, vendor, { draftEmail })
    : {
        ...decisionMakerFromVendor(vendor),
        email,
        phone: resolved.phone,
        emailTypeBadge: email || resolved.phone ? resolved.readinessLabel : null,
      };
  const savedDraftLabel = seed.keptSavedDraft ? savedDraftChannelLabel(seed.channel) : null;

  return {
    ...seed,
    card: { ...base, channel: seed.channel, savedDraftLabel },
    channelLabel: savedDraftLabel ?? resolved.readinessLabel,
    draftOptions,
    heyDraftUrl: savedDraft?.heyDraftUrl || null,
  };
}

/** Entry point for every Studio surface that shows a vendor's card or draft. */
export function resolveVendorDrawerOutreach(
  vendor: Vendor,
  decisionMaker: VendorDecisionMakerRecord | null | undefined,
  exceptions: OutreachDraftSource[],
  options?: { smsApproved?: boolean; vendorDraft?: SavedOutreachDraft | null },
): ResolvedDrawerOutreach {
  const exceptionDraft = pickVendorOutreachDraft(vendor, exceptions);
  const vendorDraft = options?.vendorDraft ?? null;
  const savedDraft =
    vendorDraft &&
    (!exceptionDraft ||
      draftUpdatedAtMs(vendorDraft) >= draftUpdatedAtMs(exceptionDraft))
      ? vendorDraft
      : exceptionDraft;
  return resolveDrawerOutreach({
    vendor,
    decisionMaker,
    savedDraft,
    smsApproved: options?.smsApproved,
  });
}

export function seedFocusDrawerOutreach(
  vendor: Vendor,
  decisionMaker: VendorDecisionMakerRecord | null | undefined,
  savedDraft: SavedOutreachDraft | null | undefined,
): SeededDrawerOutreach {
  return seedDrawerOutreach({ vendor, decisionMaker, savedDraft });
}

export function seedVendorsDrawerOutreach(
  vendor: Vendor,
  decisionMaker: VendorDecisionMakerRecord | null | undefined,
  savedDraft: SavedOutreachDraft | null | undefined = null,
): SeededDrawerOutreach {
  return seedDrawerOutreach({
    vendor,
    decisionMaker,
    savedDraft,
  });
}

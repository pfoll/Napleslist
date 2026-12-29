import {
  SMS_MAX_SEGMENTS,
  buildChannelDraft,
  countSmsSegments,
  isValidEmail,
  normalizeOutreachChannel,
  type OutreachChannel,
} from "@/lib/outreach-channel";
import {
  resolveOutreachChannel,
  type VendorDecisionMakerRecord,
} from "@/lib/vendor-decision-makers";
import type { AgentDeliverable, ExceptionItem, Vendor } from "@/lib/types";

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
};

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
  return isValidEmail(draft?.to) ? String(draft!.to).trim() : null;
}

function draftUpdatedAtMs(draft: SavedOutreachDraft | null | undefined): number {
  const raw = String(draft?.updatedAt ?? "").trim();
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Pick the single outreach draft both drawers should read for a vendor.
 * Prefer the newest operator-saved deliverable; otherwise the newest auto draft
 * (used only for draftEmail / display when operator-saved; auto content does not
 * override the resolver channel).
 */
export function pickVendorOutreachDraft(
  vendor: Pick<Vendor, "id" | "slug">,
  exceptions: ExceptionItem[],
): SavedOutreachDraft | null {
  const related = exceptions.filter(
    (exception) =>
      exception.entityId === vendor.id ||
      exception.id === `ex-founding-${vendor.slug}` ||
      String(exception.id ?? "").startsWith(`ex-founding-${vendor.slug}-`),
  );
  const withDeliverable = related
    .map((exception) => exception.deliverable)
    .filter((item): item is AgentDeliverable => Boolean(item));

  if (withDeliverable.length === 0) return null;

  const asSaved = (item: AgentDeliverable): SavedOutreachDraft => ({
    channel: item.channel,
    to: item.to,
    subject: item.subject,
    body: item.body,
    heyDraftUrl: item.heyDraftUrl ?? null,
    heyDraftId: item.heyDraftId ?? null,
    operatorSaved: Boolean(
      (item as AgentDeliverable & { operatorSaved?: boolean }).operatorSaved ||
        item.heyDraftUrl ||
        item.heyDraftId,
    ),
    updatedAt: item.updatedAt ?? null,
  });

  const saved = withDeliverable
    .map(asSaved)
    .filter((item) => isOperatorSavedDraft(item))
    .sort((left, right) => draftUpdatedAtMs(right) - draftUpdatedAtMs(left));
  if (saved[0]) return saved[0];

  return withDeliverable
    .map(asSaved)
    .sort((left, right) => draftUpdatedAtMs(right) - draftUpdatedAtMs(left))[0] ?? null;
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
  const { vendor, decisionMaker = null, savedDraft = null } = input;
  const draftEmail = draftEmailFromSaved(savedDraft);
  const resolved = resolveOutreachChannel(vendor, decisionMaker, {
    draftEmail,
  });
  const options = {
    greetFirstName: resolved.greetingName,
    toEmail: resolved.directEmail ?? resolved.officeEmail,
    phoneOverride: resolved.phone,
  };

  if (!isOperatorSavedDraft(savedDraft)) {
    const draft = buildChannelDraft(resolved.channel, vendor, options);
    return {
      channel: resolved.channel,
      to: resolved.target || draft.to,
      subject: draft.subject,
      body: draft.body,
      keptSavedDraft: false,
      replacedOverLimitSms: false,
    };
  }

  const channel = normalizeOutreachChannel(savedDraft?.channel, savedDraft?.to);
  let to = String(savedDraft?.to ?? "").trim();
  let subject = channel === "email" ? String(savedDraft?.subject ?? "") : "";
  let body = String(savedDraft?.body ?? "");
  let replacedOverLimitSms = false;

  if (channel === "sms" && countSmsSegments(body).segments > SMS_MAX_SEGMENTS) {
    const short = buildChannelDraft("sms", vendor, options);
    body = short.body;
    to = to || short.to;
    subject = "";
    replacedOverLimitSms = true;
  }

  if (!to) {
    to =
      channel === "email"
        ? resolved.target || options.toEmail || ""
        : resolved.phone || "";
  }

  return {
    channel,
    to,
    subject,
    body,
    keptSavedDraft: true,
    replacedOverLimitSms,
  };
}

/** Both drawers use the same seed helper and the same draft record. */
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

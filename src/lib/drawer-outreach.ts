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
import type { Vendor } from "@/lib/types";

export type SavedOutreachDraft = {
  channel?: string | null;
  to?: string | null;
  subject?: string | null;
  body?: string | null;
  heyDraftUrl?: string | null;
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

/** A draft counts as operator-saved when it has body copy or a HEY draft link. */
export function isOperatorSavedDraft(
  draft?: SavedOutreachDraft | null,
): boolean {
  return Boolean(String(draft?.body ?? "").trim() || draft?.heyDraftUrl);
}

/**
 * Shared Focus + Vendors drawer seed.
 *
 * - No operator-saved draft → resolver default (email preferred whenever any
 *   email exists, including an email on a saved draft `to` field).
 * - Operator-saved draft → keep channel/to/subject/body on purpose.
 * - Over-limit saved SMS (>2 segments) → keep SMS channel, swap in short template.
 */
export function seedDrawerOutreach(input: {
  vendor: Vendor;
  decisionMaker?: VendorDecisionMakerRecord | null;
  savedDraft?: SavedOutreachDraft | null;
}): SeededDrawerOutreach {
  const { vendor, decisionMaker = null, savedDraft = null } = input;
  const draftEmail = isValidEmail(savedDraft?.to)
    ? String(savedDraft!.to).trim()
    : null;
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

/**
 * Focus drawer seed path: persisted deliverable in, seeded composer value out.
 * Vendors drawer seed path: no saved draft → same helper with savedDraft null.
 */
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
): SeededDrawerOutreach {
  return seedDrawerOutreach({
    vendor,
    decisionMaker,
    savedDraft: null,
  });
}

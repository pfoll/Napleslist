"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  isOperatorSavedDraft,
  seedDrawerOutreach,
  type SeededDrawerOutreach,
} from "@/lib/drawer-outreach";
import {
  QUO_FROM_HREF,
  QUO_FROM_LABEL,
  SMS_CHAR_LIMIT,
  buildChannelDraft,
  channelSupportsSubject,
  countSmsSegments,
  isValidEmail,
  quoSmsStatusNote,
  resolveContact,
  type OutreachChannel,
} from "@/lib/outreach-channel";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import {
  resolveOutreachChannel,
  type VendorDecisionMakerRecord,
} from "@/lib/vendor-decision-makers";
import type { InteractionOutcome, Vendor } from "@/lib/types";

const CHANNELS: Array<{ id: OutreachChannel; label: string }> = [
  { id: "email", label: "Email" },
  { id: "sms", label: "Quo SMS" },
  { id: "call", label: "Quo Call" },
];

/** Voicemail is an InteractionChannel; map that UI choice to no_answer + voicemail channel. */
const OUTCOME_OPTIONS: Array<{ id: string; label: string; outcome: InteractionOutcome }> = [
  { id: "interested", label: "Interested", outcome: "interested" },
  { id: "booked_followup", label: "Booked follow-up", outcome: "booked_followup" },
  { id: "no_answer", label: "No answer", outcome: "no_answer" },
  { id: "voicemail", label: "Voicemail", outcome: "no_answer" },
  { id: "price_objection", label: "Price objection", outcome: "price_objection" },
  { id: "not_interested", label: "Not interested", outcome: "not_interested" },
];

export type OutreachComposerValue = {
  channel: OutreachChannel;
  to: string;
  subject: string;
  body: string;
  operatorSaved?: boolean;
};

export function OutreachComposer({
  vendor,
  enrichment = null,
  initial,
  onSaveHeyDraft,
  onApproveSms,
  onQueueSms,
  onMarkSent,
  onSaveEdits,
  busy = null,
  message = "",
  heyDraftUrl = null,
  showProgressActions = true,
  testIdPrefix = "outreach",
}: {
  vendor: Vendor | null | undefined;
  enrichment?: VendorDecisionMakerRecord | null;
  initial?: Partial<OutreachComposerValue> | null;
  onSaveHeyDraft?: (value: OutreachComposerValue) => void;
  onApproveSms?: (value: OutreachComposerValue) => void;
  onQueueSms?: (value: OutreachComposerValue) => void;
  onMarkSent?: (value: OutreachComposerValue) => void;
  onSaveEdits?: (value: OutreachComposerValue) => void;
  busy?: string | null;
  message?: string;
  heyDraftUrl?: string | null;
  showProgressActions?: boolean;
  testIdPrefix?: string;
}) {
  const resolved = useMemo(
    () => (vendor ? resolveOutreachChannel(vendor, enrichment) : null),
    [vendor, enrichment],
  );

  const draftOptions = useMemo(
    () => ({
      greetFirstName: resolved?.greetingName ?? null,
      toEmail:
        resolved?.directEmail ?? resolved?.officeEmail ?? null,
      phoneOverride: resolved?.phone ?? null,
    }),
    [resolved],
  );

  const contact = useMemo(
    () =>
      resolveContact({
        email: draftOptions.toEmail ?? vendor?.email,
        phone: draftOptions.phoneOverride ?? vendor?.phone,
        phoneHref: vendor?.phoneHref,
      }),
    [
      draftOptions.toEmail,
      draftOptions.phoneOverride,
      vendor?.email,
      vendor?.phone,
      vendor?.phoneHref,
    ],
  );

  const initialSeed = useMemo<SeededDrawerOutreach | null>(() => {
    if (!vendor) return null;
    return seedDrawerOutreach({
      vendor,
      decisionMaker: enrichment,
      savedDraft: initial
        ? {
            channel: initial.channel,
            to: initial.to,
            subject: initial.subject,
            body: initial.body,
            heyDraftUrl,
            operatorSaved: Boolean(heyDraftUrl || initial.operatorSaved),
          }
        : null,
    });
  }, [vendor, enrichment, initial, heyDraftUrl]);

  const seededRef = useRef<SeededDrawerOutreach | null>(initialSeed);
  const [channel, setChannel] = useState<OutreachChannel>(
    () => initialSeed?.channel ?? "email",
  );
  const [to, setTo] = useState(initialSeed?.to ?? initial?.to ?? "");
  const [subject, setSubject] = useState(initialSeed?.subject ?? initial?.subject ?? "");
  const [body, setBody] = useState(initialSeed?.body ?? initial?.body ?? "");
  const [keptSavedDraft, setKeptSavedDraft] = useState(
    () => initialSeed?.keptSavedDraft ?? false,
  );
  const [callOutcome, setCallOutcome] = useState("no_answer");
  const [callNote, setCallNote] = useState("");
  const [callMessage, setCallMessage] = useState("");
  const [loggingCall, setLoggingCall] = useState(false);
  const [copied, setCopied] = useState(false);

  // Shared Focus + Vendors seed: resolver default when no operator-saved draft;
  // keep operator-saved drafts; replace over-limit SMS with the short template.
  useEffect(() => {
    if (!vendor) {
      seededRef.current = null;
      setChannel("email");
      setTo(initial?.to ?? "");
      setSubject(initial?.subject ?? "");
      setBody(initial?.body ?? "");
      setKeptSavedDraft(false);
      return;
    }
    const seeded = seedDrawerOutreach({
      vendor,
      decisionMaker: enrichment,
      savedDraft: initial
        ? {
            channel: initial.channel,
            to: initial.to,
            subject: initial.subject,
            body: initial.body,
            heyDraftUrl,
            operatorSaved: Boolean(
              heyDraftUrl ||
                (initial as { operatorSaved?: boolean }).operatorSaved,
            ),
          }
        : null,
    });
    seededRef.current = seeded;
    setChannel(seeded.channel);
    setTo(seeded.to);
    setSubject(seeded.subject);
    setBody(seeded.body);
    setKeptSavedDraft(seeded.keptSavedDraft);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed on vendor/enrichment/persisted draft
  }, [
    vendor?.id,
    enrichment?.vendorSlug,
    enrichment?.companyName,
    enrichment?.emailType,
    enrichment?.contactName,
    enrichment?.email,
    enrichment?.officeEmail,
    enrichment?.phone,
    enrichment?.recommendedChannel,
    initial?.channel,
    initial?.body,
    initial?.subject,
    initial?.to,
    heyDraftUrl,
  ]);

  const value = useMemo<OutreachComposerValue>(
    () => ({
      channel,
      to,
      subject: channelSupportsSubject(channel) ? subject : "",
      body,
    }),
    [channel, to, subject, body],
  );

  const smsMetrics = countSmsSegments(body);
  const emailReady = contact.hasEmail || isValidEmail(to);
  const phoneReady = Boolean(contact.phone || (to && !isValidEmail(to)));
  const fromLabel = channel === "email" ? STUDIO_FOUNDER_FROM : QUO_FROM_LABEL;
  const sendingNote = quoSmsStatusNote();
  const showSavedBadge =
    keptSavedDraft ||
    isOperatorSavedDraft({
      body: initial?.body,
      heyDraftUrl,
      operatorSaved: (initial as { operatorSaved?: boolean } | undefined)?.operatorSaved,
    });
  const telHref =
    vendor?.phoneHref ||
    (to ? `tel:+1${to.replace(/\D/g, "")}` : QUO_FROM_HREF);

  function switchChannel(next: OutreachChannel) {
    setChannel(next);
    if (!vendor) {
      if (!channelSupportsSubject(next)) setSubject("");
      return;
    }
    const seeded = seededRef.current;
    // Returning to the seeded channel restores the saved/default draft; never
    // rewrite the persisted draft when the operator only switches tabs.
    if (seeded && next === seeded.channel) {
      setTo(seeded.to);
      setSubject(seeded.subject);
      setBody(seeded.body);
      return;
    }
    const draft = buildChannelDraft(next, vendor, draftOptions);
    setTo(draft.to);
    setSubject(draft.subject);
    setBody(draft.body);
  }

  async function logCallOutcome() {
    if (!vendor) return;
    setLoggingCall(true);
    setCallMessage("");
    const option = OUTCOME_OPTIONS.find((item) => item.id === callOutcome) ?? OUTCOME_OPTIONS[2]!;
    const summaryParts = [
      `Quo call logged from Studio to ${to || vendor.phone || "no phone"}.`,
      option.id === "voicemail" ? "Left voicemail." : "",
      callNote.trim(),
    ].filter(Boolean);
    try {
      const response = await fetch("/api/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: vendor.id,
          vendorName: vendor.displayName,
          category: vendor.category,
          channel: option.id === "voicemail" ? "voicemail" : "phone_call",
          direction: "outbound",
          outcome: option.outcome,
          summary: summaryParts.join(" "),
          lessonLearned: callNote.trim(),
          nextStepDate: null,
        }),
      });
      if (!response.ok) {
        setCallMessage("Could not log that call outcome.");
        return;
      }
      setCallMessage("Call outcome logged into Studio decisions.");
      setCallNote("");
    } catch {
      setCallMessage("Could not reach the interactions API.");
    } finally {
      setLoggingCall(false);
    }
  }

  async function copyBody() {
    const parts =
      channel === "email"
        ? [`From: ${STUDIO_FOUNDER_FROM}`, subject, body]
        : [`From: ${QUO_FROM_LABEL}`, `To: ${to}`, body];
    await navigator.clipboard.writeText(parts.filter(Boolean).join("\n\n"));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="space-y-4" data-testid={`${testIdPrefix}-composer`}>
      <div
        className="flex flex-wrap gap-1 rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-1"
        role="tablist"
        aria-label="Outreach channel"
        data-testid={`${testIdPrefix}-channel-switcher`}
      >
        {CHANNELS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={channel === item.id}
            data-testid={`${testIdPrefix}-channel-${item.id}`}
            className={`min-h-9 flex-1 rounded-[10px] px-3 text-[12.5px] font-semibold transition ${
              channel === item.id
                ? "bg-white text-[var(--nl-teal)] shadow-sm"
                : "text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
            }`}
            onClick={() => switchChannel(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {showSavedBadge ? (
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--nl-teal)]"
          data-testid={`${testIdPrefix}-saved-draft-badge`}
        >
          Saved draft
        </p>
      ) : null}

      {channel === "email" && !emailReady ? (
        <div
          className="rounded-[12px] border border-dashed border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] px-4 py-5 text-center"
          data-testid={`${testIdPrefix}-email-empty`}
        >
          <p className="text-[14px] font-semibold text-[var(--nl-ink)]">No email on file</p>
          <p className="mt-1 text-[13px] text-[var(--nl-ink-2)]">
            Add or enrich an email address before drafting HEY email outreach. Phone numbers never go in the email To field.
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-[var(--nl-ink-2)]" data-testid={`${testIdPrefix}-from`}>
            From: {fromLabel}
          </p>
          <label className="block text-sm text-[var(--nl-ink-2)]">
            To
            <input
              value={to}
              onChange={(event) => setTo(event.target.value)}
              placeholder={channel === "email" ? "Email address" : "Phone number"}
              data-testid={`${testIdPrefix}-to`}
              className="mt-2 min-h-11 w-full rounded-xl border border-[var(--nl-border)] bg-white px-3 text-[var(--nl-ink)]"
            />
          </label>

          {channelSupportsSubject(channel) ? (
            <label className="block text-sm text-[var(--nl-ink-2)]" data-testid={`${testIdPrefix}-subject-field`}>
              Subject
              <input
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                data-testid={`${testIdPrefix}-subject`}
                className="mt-2 min-h-11 w-full rounded-xl border border-[var(--nl-border)] bg-white px-3 text-[var(--nl-ink)]"
              />
            </label>
          ) : null}

          <label className="block text-sm text-[var(--nl-ink-2)]">
            <span className="flex items-center justify-between gap-3">
              <span>{channel === "call" ? "Call script" : "Message"}</span>
              {channel === "sms" ? (
                <span
                  className={`studio-mono text-xs ${smsMetrics.overLimit ? "text-[var(--nl-coral)]" : ""}`}
                  data-testid={`${testIdPrefix}-sms-counter`}
                >
                  {smsMetrics.label}
                </span>
              ) : null}
            </span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              maxLength={channel === "sms" ? SMS_CHAR_LIMIT : undefined}
              data-testid={`${testIdPrefix}-body`}
              className={`mt-2 w-full rounded-xl border border-[var(--nl-border)] bg-white p-3 text-[15px] leading-7 text-[var(--nl-ink)] ${
                channel === "call" ? "min-h-40" : "min-h-52"
              }`}
            />
          </label>
        </>
      )}

      {sendingNote ? (
        <p
          className="text-[12px] text-[var(--nl-ink-3)]"
          data-testid={`${testIdPrefix}-sending-note`}
        >
          {sendingNote}
        </p>
      ) : null}

      {channel === "call" ? (
        <div
          className="space-y-3 rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-3"
          data-testid={`${testIdPrefix}-call-logger`}
        >
          <p className="text-[12.5px] font-semibold text-[var(--nl-ink)]">Log Call Outcome</p>
          <label className="block text-sm text-[var(--nl-ink-2)]">
            Outcome
            <select
              value={callOutcome}
              onChange={(event) => setCallOutcome(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-[var(--nl-border)] bg-white px-3 text-[var(--nl-ink)]"
            >
              {OUTCOME_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-[var(--nl-ink-2)]">
            Note
            <input
              value={callNote}
              onChange={(event) => setCallNote(event.target.value)}
              placeholder="What happened on the call"
              className="mt-2 min-h-11 w-full rounded-lg border border-[var(--nl-border)] bg-white px-3 text-[var(--nl-ink)]"
            />
          </label>
          {callMessage ? <p className="text-sm text-[var(--nl-gold-ink)]">{callMessage}</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {channel === "email" ? (
          <button
            className="btn border border-[#d4af6a]/45 bg-emerald-600 text-white disabled:opacity-40"
            type="button"
            disabled={Boolean(busy) || !emailReady}
            data-testid={`${testIdPrefix}-save-hey`}
            onClick={() => onSaveHeyDraft?.(value)}
          >
            {busy === "save_hey_draft" ? "Saving to HEY…" : "Save to HEY Drafts"}
          </button>
        ) : null}

        {channel === "sms" ? (
          <>
            <button
              className="btn border border-[rgba(14,86,100,0.35)] bg-[var(--nl-teal)] text-white disabled:opacity-40"
              type="button"
              disabled={Boolean(busy) || !phoneReady || smsMetrics.overLimit}
              data-testid={`${testIdPrefix}-approve-sms`}
              onClick={() => onApproveSms?.(value)}
            >
              {busy === "approve_sms" ? "Saving…" : "Approve Quo SMS Draft"}
            </button>
            <button
              className="btn btn-ghost disabled:opacity-40"
              type="button"
              disabled={Boolean(busy) || !phoneReady || smsMetrics.overLimit}
              data-testid={`${testIdPrefix}-queue-sms`}
              onClick={() => onQueueSms?.(value)}
            >
              Queue for Quo SMS
            </button>
          </>
        ) : null}

        {channel === "call" ? (
          <>
            <a
              href={telHref}
              className="btn border border-[rgba(14,86,100,0.35)] bg-[var(--nl-teal)] text-white no-underline"
              data-testid={`${testIdPrefix}-open-quo`}
            >
              Open in Quo
            </a>
            <button
              className="btn btn-ghost disabled:opacity-40"
              type="button"
              disabled={loggingCall || !vendor}
              data-testid={`${testIdPrefix}-log-call`}
              onClick={() => void logCallOutcome()}
            >
              {loggingCall ? "Logging…" : "Log Call Outcome"}
            </button>
          </>
        ) : null}

        {heyDraftUrl && channel === "email" ? (
          <a
            href={heyDraftUrl}
            target="_blank"
            rel="noreferrer"
            className="btn border border-emerald-300/40 bg-emerald-500/10 text-emerald-700"
          >
            Open Draft in HEY ↗
          </a>
        ) : null}

        <button className="btn btn-ghost" type="button" onClick={() => void copyBody()}>
          {copied ? "Copied ✓" : "Copy Text"}
        </button>

        {showProgressActions ? (
          <>
            <button
              className="rounded-full px-3 py-2 text-sm text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)] disabled:opacity-40"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => onSaveEdits?.(value)}
            >
              {busy === "save_edits" ? "Saving…" : "Save Edits"}
            </button>
            <button
              className="rounded-full px-3 py-2 text-sm text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)] disabled:opacity-40"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => onMarkSent?.(value)}
            >
              {busy === "mark_sent" ? "Logging…" : "Mark Sent"}
            </button>
          </>
        ) : null}
      </div>
      {message ? <p className="text-sm text-[var(--nl-gold-ink)]">{message}</p> : null}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveVendorContact } from "@/components/admin/DecisionMakerCard";
import {
  OUTREACH_CHANNELS,
  QUO_FROM_LABEL,
  QUO_SMS_STATUS_NOTE,
  SMS_CHAR_LIMIT,
  buildComposerSeed,
  callHrefFor,
  channelCtaLabel,
  countSmsSegments,
  isEmailRecipient,
  isPhoneLike,
  isValidEmail,
  parseCallBullets,
  stripEmDashes,
  toTelHref,
  type OutreachChannel,
  type OutreachDraft,
} from "@/lib/outreach-channel";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import type {
  AgentDeliverable,
  DecisionRecord,
  ExceptionItem,
  InteractionOutcome,
  QueuedSmsDraft,
  Vendor,
} from "@/lib/types";

const OUTCOMES: Array<{ id: string; label: string; outcome: InteractionOutcome }> = [
  { id: "interested", label: "Interested", outcome: "interested" },
  { id: "booked_followup", label: "Booked follow-up", outcome: "booked_followup" },
  { id: "closed_won", label: "Closed won", outcome: "closed_won" },
  { id: "no_answer", label: "No answer", outcome: "no_answer" },
  { id: "voicemail", label: "Left voicemail", outcome: "no_answer" },
  { id: "price_objection", label: "Price objection", outcome: "price_objection" },
  { id: "not_interested", label: "Not interested", outcome: "not_interested" },
];

const field = "w-full rounded-xl border border-[var(--nl-border)] bg-white text-[var(--nl-ink)]";
const primary =
  "inline-flex min-h-10 items-center justify-center rounded-[10px] bg-[var(--nl-teal)] px-3.5 text-[13px] font-semibold text-white no-underline hover:bg-[var(--nl-teal-hover)] hover:text-white disabled:cursor-not-allowed disabled:opacity-40";
const secondary =
  "inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--nl-border)] bg-white px-3 text-[13px] font-semibold text-[var(--nl-teal)] no-underline hover:bg-[var(--nl-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-40";
const quiet =
  "rounded-[10px] px-2 py-2 text-[13px] text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)] disabled:opacity-40";

type ApiResult = {
  ok?: boolean;
  error?: string;
  exception?: ExceptionItem;
  decision?: DecisionRecord;
  draft?: QueuedSmsDraft;
  heyDraftUrl?: string | null;
  webhook?: { reason?: string };
};

export function OutreachComposer({
  vendor = null,
  exception = null,
  queued = null,
  onExceptionUpdate,
  onQueued,
  onDecision,
  onVendorPatched,
  testIdPrefix: id = "outreach",
}: {
  vendor?: Vendor | null;
  exception?: ExceptionItem | null;
  queued?: QueuedSmsDraft | null;
  onExceptionUpdate?: (exception: ExceptionItem) => void;
  onQueued?: (draft: QueuedSmsDraft) => void;
  onDecision?: (decision: DecisionRecord) => void;
  onVendorPatched?: (patch: Partial<Vendor>) => void;
  testIdPrefix?: string;
}) {
  const deliverable = exception?.deliverable ?? null;
  const founding = !exception || exception.type === "founding-pitch";
  const editorial = exception?.type === "editorial";
  const seedKey = JSON.stringify([deliverable?.channel, deliverable?.to, deliverable?.subject, deliverable?.body]);

  function makeSeed() {
    const next = buildComposerSeed(vendor, deliverable, founding, editorial);
    if (!exception && queued) {
      next.drafts.sms = { ...next.drafts.sms, to: next.drafts.sms.to || queued.to, body: queued.body };
    }
    return next;
  }

  const [seed, setSeed] = useState(makeSeed);
  const [channel, setChannel] = useState<OutreachChannel>(seed.channel);
  const [drafts, setDrafts] = useState(seed.drafts);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [heyUrl, setHeyUrl] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [adding, setAdding] = useState("");
  const lastKey = useRef(seedKey);

  // Adopt drafts that arrive from Grok Bot. Ignore our own saves so edits on other tabs survive.
  useEffect(() => {
    if (lastKey.current === seedKey) return;
    lastKey.current = seedKey;
    const next = makeSeed();
    setSeed(next);
    setChannel(next.channel);
    setDrafts(next.drafts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedKey]);

  // Fill in a newly recorded email or phone without resetting other edits.
  const contactKey = [vendor?.email, vendor?.phone, vendor?.decisionMakerEmail, vendor?.decisionMakerPhone].join("|");
  useEffect(() => {
    const next = makeSeed();
    setSeed(next);
    setDrafts((current) => {
      const merged = { ...current };
      for (const { id: key } of OUTREACH_CHANNELS) {
        if (!seed.editableRecipient && next.drafts[key].to && seed.drafts[key].to !== next.drafts[key].to) merged[key] = { ...merged[key], to: next.drafts[key].to };
      }
      return merged;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactKey]);

  const draft = drafts[channel];
  const surface = exception ? "focus" : "vendor";
  const tid = (name: string) => `${id}-${name}`;
  const isEmail = channel === "email";
  const telHref = callHrefFor(draft, seed.contact);
  const recipientOk = isEmail
    ? isEmailRecipient(draft.to) || (seed.editableRecipient && !isPhoneLike(draft.to))
    : Boolean(telHref);
  const empty = !seed.editableRecipient && !recipientOk;
  const sms = countSmsSegments(drafts.sms.body);
  const contentOk =
    Boolean(draft.body.trim()) &&
    (channel !== "sms" || !sms.overLimit) &&
    (!isEmail || exception !== null || Boolean(draft.subject.trim()));
  const canAct = !busy && recipientOk && contentOk;
  const heyDraftUrl = heyUrl ?? deliverable?.heyDraftUrl ?? null;
  const isQueued = Boolean(queued && queued.body === drafts.sms.body.trim());

  function update(patch: Partial<OutreachDraft>) {
    setDrafts((current) => ({ ...current, [channel]: { ...current[channel], ...patch } }));
  }

  function switchTo(next: OutreachChannel) {
    setChannel(next);
    setMessage("");
    setAdding("");
    setLogOpen(false);
  }

  function adopt(saved?: ExceptionItem) {
    if (!saved) return;
    const d: AgentDeliverable | undefined = saved.deliverable;
    lastKey.current = JSON.stringify([d?.channel, d?.to, d?.subject, d?.body]);
    onExceptionUpdate?.(saved);
  }

  async function post(action: string, url: string, payload: object, success: string): Promise<ApiResult | null> {
    setBusy(action);
    setMessage("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as ApiResult;
      adopt(data.exception);
      if (!response.ok || data.ok === false) {
        setMessage(data.webhook?.reason || data.error || "Could not complete that action.");
        return null;
      }
      setMessage(success);
      return data;
    } catch {
      setMessage("Could not reach Studio. Try again.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  const target = { vendorId: vendor?.id ?? exception?.entityId, ...(exception ? { exceptionId: exception.id } : {}) };

  function deliverableAction(action: "save_edits" | "save_hey_draft" | "mark_sent", success: string) {
    return post(action, "/api/deliverables", { exceptionId: exception?.id, action, deliverable: draft }, success);
  }

  async function saveHey() {
    if (exception) return void deliverableAction("save_hey_draft", "Asked Grok Bot to save this draft in HEY.");
    const data = await post(
      "save_hey_draft",
      "/api/actions/hey-draft",
      { vendorId: vendor?.id, to: draft.to, subject: draft.subject, body: draft.body, source: "vendor-outreach" },
      "Asked Grok Bot to save this draft in HEY.",
    );
    if (data?.heyDraftUrl) setHeyUrl(data.heyDraftUrl);
  }

  async function queueSms() {
    const data = await post(
      "queue_sms",
      "/api/outreach",
      { ...target, action: "queue_sms", to: draft.to, body: draft.body },
      "Queued for Quo SMS. Nothing was sent.",
    );
    if (data?.draft) {
      update({ body: data.draft.body });
      onQueued?.(data.draft);
    }
  }

  async function logCall(event: FormEvent) {
    event.preventDefault();
    const choice = OUTCOMES.find((item) => item.id === outcome);
    if (!choice) return;
    const data = await post(
      "log_call",
      "/api/outreach",
      { ...target, action: "log_call", to: draft.to, body: draft.body, outcome: choice.outcome, voicemail: choice.id === "voicemail", note },
      `Call outcome logged: ${choice.label}.`,
    );
    if (data?.decision) {
      onDecision?.(data.decision);
      setOutcome("");
      setNote("");
      setLogOpen(false);
    }
  }

  async function copy() {
    const text = isEmail ? `From: ${STUDIO_FOUNDER_FROM}\nSubject: ${draft.subject}\n\n${draft.body}` : draft.body;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setMessage("Could not copy to the clipboard.");
    }
  }

  async function addContact(event: FormEvent) {
    event.preventDefault();
    if (!vendor) return;
    const value = adding.trim();
    if (isEmail ? !isValidEmail(value) : !isPhoneLike(value)) {
      setMessage(isEmail ? "Enter a valid email address." : "Enter a valid phone number.");
      return;
    }
    const patch: Partial<Vendor> = isEmail ? { email: value } : { phone: value, phoneHref: toTelHref(value) };
    setBusy("add");
    setMessage("");
    try {
      await saveVendorContact(vendor.id, patch);
      onVendorPatched?.(patch);
      setAdding("");
    } catch {
      setMessage("Could not save that contact.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3" data-testid={tid("composer")} data-channel={channel}>
      <div className="grid grid-cols-3 gap-1 rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-1" role="tablist" aria-label="Outreach channel" data-testid={tid("channel-switcher")}>
        {OUTREACH_CHANNELS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={channel === item.id}
            aria-controls={tid("panel")}
            data-testid={tid(`channel-${item.id}`)}
            className={`min-h-9 rounded-[9px] px-2 text-[13px] font-semibold transition ${
              channel === item.id ? "bg-white text-[var(--nl-teal)] shadow-sm" : "text-[var(--nl-ink-2)] hover:text-[var(--nl-ink)]"
            }`}
            onClick={() => switchTo(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div id={tid("panel")} role="tabpanel" className="space-y-3">
        {empty ? (
          <div className="rounded-[12px] border border-dashed border-[var(--nl-border-strong)] bg-[var(--nl-surface-insight)] p-4" data-testid={tid(`${isEmail ? "email" : "phone"}-empty`)}>
            <p className="text-[14px] font-semibold text-[var(--nl-ink)]">
              {isEmail ? "No email address on file" : "No phone number on file"}
            </p>
            <p className="mt-1 text-[13px] leading-5 text-[var(--nl-ink-2)]">
              {isEmail
                ? `Add or enrich an email address for ${vendor?.displayName} before drafting an email.${seed.contact.hasPhone ? " Quo SMS and Quo Call are available now." : ""}`
                : `Add a phone number for ${vendor?.displayName} before using Quo.`}
            </p>
            {onVendorPatched ? (
              <form className="mt-3 flex gap-2" noValidate onSubmit={(e) => void addContact(e)}>
                <input
                  type={isEmail ? "email" : "tel"}
                  value={adding}
                  onChange={(e) => setAdding(e.target.value)}
                  aria-label={isEmail ? "New email address" : "New phone number"}
                  placeholder={isEmail ? "name@company.com" : "(239) 555-0100"}
                  className={`${field} min-h-10 min-w-0 flex-1 px-3 text-[13px]`}
                />
                <button type="submit" className={secondary} disabled={Boolean(busy) || !adding.trim()}>Add</button>
              </form>
            ) : null}
          </div>
        ) : (
          <>
            <div className="space-y-1 rounded-[12px] border border-[var(--nl-border)] px-3 py-2 text-[13px] text-[var(--nl-ink-2)]">
              {isEmail ? (
                <p data-testid={tid("from")}><span data-testid="studio-founder-from">From: {STUDIO_FOUNDER_FROM}</span></p>
              ) : (
                <p data-testid={tid("from")}>From: {QUO_FROM_LABEL}</p>
              )}
              {seed.editableRecipient ? (
                <label className="flex items-center gap-1.5">
                  To:
                  <input
                    value={draft.to}
                    onChange={(e) => update({ to: e.target.value })}
                    placeholder={isEmail ? "Email address" : "Phone number"}
                    aria-invalid={!recipientOk}
                    className={`${field} min-h-8 min-w-0 flex-1 px-2`}
                    data-testid={tid("to")}
                  />
                </label>
              ) : (
                <p className="break-all" data-testid={tid("to")}>To: {draft.to}</p>
              )}
            </div>
            {seed.editableRecipient && !recipientOk ? (
              <p className="text-[12px] text-[var(--nl-attention)]">{isEmail ? "Enter a valid email address." : "Enter a valid phone number."}</p>
            ) : null}

            {isEmail ? (
              <label className="block text-[13px] text-[var(--nl-ink-2)]">
                Subject
                <input value={draft.subject} onChange={(e) => update({ subject: e.target.value })} data-testid={tid("subject")} className={`${field} mt-1 min-h-10 px-3`} />
              </label>
            ) : null}

            {channel === "call" ? (
              <div>
                <p className="text-[13px] text-[var(--nl-ink-2)]">Call script</p>
                <ul className="mt-1 list-disc space-y-2 rounded-[12px] bg-[var(--nl-surface-insight)] py-3 pl-7 pr-3 text-[14px] leading-6 text-[var(--nl-ink)]" data-testid={tid("call-script")}>
                  {parseCallBullets(draft.body).map((line, index) => {
                    const split = line.match(/^([^:]{1,60}):\s+([\s\S]+)$/);
                    return (
                      <li key={index}>
                        {split ? <><strong className="font-semibold">{split[1]}:</strong> {split[2]}</> : line}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <label className="block text-[13px] text-[var(--nl-ink-2)]">
                <span className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>{channel === "sms" ? "SMS message" : "Message"}</span>
                  {channel === "sms" ? (
                    <span className={`studio-mono text-[11.5px] ${sms.overLimit ? "text-[var(--nl-attention)]" : "text-[var(--nl-ink-2)]"}`} data-testid={tid("sms-counter")} aria-live="polite">
                      {sms.label}
                    </span>
                  ) : null}
                </span>
                <textarea
                  value={draft.body}
                  onChange={(e) => update({ body: channel === "sms" ? stripEmDashes(e.target.value) : e.target.value })}
                  maxLength={channel === "sms" ? SMS_CHAR_LIMIT : undefined}
                  rows={channel === "sms" ? 5 : 6}
                  data-testid={tid("body")}
                  className={`${field} mt-1 p-3 text-[14px] leading-6`}
                />
              </label>
            )}
          </>
        )}

        {channel === "sms" ? (
          <p className="text-[12px] text-[var(--nl-ink-2)]" data-testid={tid("sms-note")}>
            {QUO_SMS_STATUS_NOTE}
            {isQueued ? <span className="ml-1.5 font-semibold text-[var(--nl-observed)]" data-testid={tid("sms-queued")}>· Queued</span> : null}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {isEmail ? (
            <button type="button" className={primary} disabled={!canAct} data-testid={tid("save-hey")} onClick={() => void saveHey()}>
              {busy === "save_hey_draft" ? "Saving to HEY..." : channelCtaLabel("email")}
            </button>
          ) : null}
          {channel === "sms" ? (
            <button type="button" className={primary} disabled={!canAct || isQueued} data-testid={tid("approve-sms")} onClick={() => void queueSms()}>
              {busy === "queue_sms" ? "Queueing..." : channelCtaLabel("sms", surface)}
            </button>
          ) : null}
          {channel === "call" ? (
            <>
              {telHref ? (
                <a href={telHref} className={`${primary} mr-1`} data-testid={tid("open-quo")}>Open in Quo</a>
              ) : (
                <button type="button" className={primary} disabled data-testid={tid("open-quo")}>Open in Quo</button>
              )}
              <button type="button" className={secondary} aria-expanded={logOpen} disabled={Boolean(busy) || !recipientOk} data-testid={tid("log-call")} onClick={() => setLogOpen((open) => !open)}>
                {channelCtaLabel("call")}
              </button>
            </>
          ) : null}
          {isEmail && heyDraftUrl ? (
            <a href={heyDraftUrl} target="_blank" rel="noreferrer" className={secondary}>Open Draft in HEY ↗</a>
          ) : null}
          {!empty ? (
            <button type="button" className={quiet} onClick={() => void copy()}>{copied ? "Copied ✓" : "Copy Text"}</button>
          ) : null}
          {exception && !empty && channel !== "call" ? (
            <>
              <button type="button" className={quiet} disabled={!canAct} onClick={() => void deliverableAction("save_edits", "Edits saved.")}>
                {busy === "save_edits" ? "Saving..." : "Save Edits"}
              </button>
              <button type="button" className={quiet} disabled={!canAct} onClick={() => void deliverableAction("mark_sent", "Marked sent and logged in Calls & Emails.")}>
                {busy === "mark_sent" ? "Logging..." : "Mark Sent"}
              </button>
            </>
          ) : null}
        </div>

        {channel === "call" && logOpen ? (
          <form className="space-y-2 rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-3" data-testid={tid("call-logger")} onSubmit={(e) => void logCall(e)}>
            <select aria-label="Call outcome" required value={outcome} onChange={(e) => setOutcome(e.target.value)} className={`${field} min-h-10 px-3 text-[13px]`}>
              <option value="" disabled>Choose an outcome</option>
              {OUTCOMES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
            <textarea aria-label="Call notes" placeholder="Notes or lesson learned (optional)" value={note} onChange={(e) => setNote(e.target.value.replace(/\u2014/g, ", "))} rows={2} className={`${field} p-2.5 text-[13px]`} />
            <button type="submit" className={primary} disabled={!outcome || Boolean(busy)}>
              {busy === "log_call" ? "Saving..." : "Save outcome"}
            </button>
          </form>
        ) : null}

        {message ? <p role="status" className="text-[13px] text-[var(--nl-gold-ink)]" data-testid={tid("status")}>{message}</p> : null}
      </div>
    </div>
  );
}

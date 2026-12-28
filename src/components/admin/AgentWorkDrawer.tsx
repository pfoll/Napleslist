"use client";

import { useEffect, useState } from "react";
import { stripeCheckoutLinks } from "@/lib/stripe-links";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import type {
  AgentStatus,
  DeliverableChannel,
  ExceptionItem,
} from "@/lib/types";

const STEPS = [
  "Sent to Grok Bot",
  "Drafting",
  "Ready for Review",
  "Saved in HEY Drafts",
] as const;

const IN_FLIGHT: AgentStatus[] = ["dispatched", "working", "saving_draft"];

type DraftForm = {
  channel: DeliverableChannel;
  to: string;
  subject: string;
  body: string;
};

function stepIndex(status?: AgentStatus) {
  if (status === "completed" || status === "saving_draft") return 4;
  if (status === "ready_for_review") return 3;
  if (status === "working" || status === "failed") return 2;
  if (status === "dispatched") return 1;
  return 0;
}

function formFrom(exception: ExceptionItem): DraftForm {
  return {
    channel: exception.deliverable?.channel ?? "email",
    to: exception.deliverable?.to ?? "",
    subject: exception.deliverable?.subject ?? "",
    body: exception.deliverable?.body ?? "",
  };
}

function wordCount(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function isAgentWorkInFlight(status?: AgentStatus) {
  return IN_FLIGHT.includes(status ?? "idle");
}

export function DraftReviewCard({
  exception,
  onExceptionUpdate,
}: {
  exception: ExceptionItem;
  onExceptionUpdate: (exception: ExceptionItem) => void;
}) {
  const [form, setForm] = useState<DraftForm>(formFrom(exception));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState<"script" | string | null>(null);

  const deliverable = exception.deliverable;

  useEffect(() => {
    if (dirty) return;
    setForm({
      channel: deliverable?.channel ?? "email",
      to: deliverable?.to ?? "",
      subject: deliverable?.subject ?? "",
      body: deliverable?.body ?? "",
    });
  }, [
    dirty,
    deliverable?.body,
    deliverable?.channel,
    deliverable?.subject,
    deliverable?.to,
  ]);

  const checkoutLinks = deliverable?.checkoutLinks?.length
    ? deliverable.checkoutLinks
    : stripeCheckoutLinks()
        .filter((link) => link.external)
        .map((link) => ({ label: link.label, url: link.href }));
  const currentStep = stepIndex(exception.agentStatus);
  const phoneOnly = !form.to.trim();
  const showEditor = Boolean(
    deliverable ||
      exception.agentStatus === "ready_for_review" ||
      exception.agentStatus === "saving_draft" ||
      exception.agentStatus === "completed",
  );
  const working = isAgentWorkInFlight(exception.agentStatus);

  async function copyValue(id: "script" | string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1600);
  }

  async function runAction(action: "save_edits" | "save_hey_draft" | "mark_sent") {
    setBusy(action);
    setMessage("");
    try {
      const response = await fetch("/api/deliverables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exceptionId: exception.id,
          action,
          deliverable: form,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        exception?: ExceptionItem;
        webhook?: { ok?: boolean; reason?: string };
      };
      if (data.exception) {
        onExceptionUpdate(data.exception);
        setDirty(false);
        setForm(formFrom(data.exception));
      }
      if (!response.ok || data.ok === false) {
        setMessage(data.webhook?.reason || data.error || "Could not update that draft.");
        return;
      }
      if (action === "save_edits") setMessage("Edits saved.");
      if (action === "save_hey_draft") {
        setMessage("Asked Grok Bot to save this draft in HEY.");
      }
      if (action === "mark_sent") {
        setMessage("Marked sent and logged in Calls & Emails.");
      }
    } catch {
      setMessage("Could not reach the deliverable API.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-8">
      <div className="flex items-center gap-2">
        {STEPS.map((label, index) => {
          const step = index + 1;
          const done =
            currentStep > step ||
            (currentStep === 4 && step === 4 && exception.agentStatus === "completed");
          const active =
            currentStep === step ||
            (currentStep === 4 && step === 4 && exception.agentStatus === "saving_draft");
          return (
            <div key={label} className="flex min-w-0 flex-1 items-center gap-2">
              <div
                className={`h-1.5 flex-1 rounded-full ${
                  done ? "bg-emerald-400/80" : active ? "bg-[#d4af6a]" : "bg-white/10"
                }`}
                title={label}
              />
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[#8aa0a8]">
        {exception.agentStatus === "saving_draft"
          ? "Saving HEY Draft"
          : exception.agentStatus === "failed"
            ? "Draft failed"
            : (STEPS[Math.max(0, currentStep - 1)] ?? "Waiting")}
        {working ? " · watching live" : ""}
      </p>

      {exception.agentStatus === "failed" ? (
        <p className="mt-4 text-sm text-[#ffb4b4]">
          {exception.agentSummary || "Grok Bot could not finish this draft."}
        </p>
      ) : null}

      {showEditor ? (
        <div className="mt-6 space-y-4">
          {form.channel === "email" ? (
            <p className="text-sm text-[#9bb0b6]" data-testid="studio-founder-from">
              From: {STUDIO_FOUNDER_FROM}
            </p>
          ) : null}
          <label className="block text-sm text-[#9bb0b6]">
            To
            <input
              value={form.to}
              onChange={(event) => {
                setDirty(true);
                setForm((current) => ({ ...current, to: event.target.value }));
              }}
              placeholder="Email or phone"
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#090d10] px-3 text-white"
            />
          </label>
          <label className="block text-sm text-[#9bb0b6]">
            Subject
            <input
              value={form.subject}
              onChange={(event) => {
                setDirty(true);
                setForm((current) => ({ ...current, subject: event.target.value }));
              }}
              className="mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-[#090d10] px-3 text-white"
            />
          </label>
          <label className="block text-sm text-[#9bb0b6]">
            <span className="flex items-center justify-between gap-3">
              <span>Message Body</span>
              <span className="studio-mono text-xs">{wordCount(form.body)} words</span>
            </span>
            <textarea
              value={form.body}
              onChange={(event) => {
                setDirty(true);
                setForm((current) => ({ ...current, body: event.target.value }));
              }}
              className="mt-2 min-h-52 w-full rounded-xl border border-white/10 bg-[#090d10] p-3 text-[15px] leading-7 text-white"
            />
          </label>

          <div className="flex flex-wrap gap-2">
            <select
              value={form.channel}
              onChange={(event) => {
                setDirty(true);
                setForm((current) => ({
                  ...current,
                  channel: event.target.value as DeliverableChannel,
                }));
              }}
              className="min-h-9 rounded-full border border-white/10 bg-[#090d10] px-3 text-xs text-white"
            >
              <option value="email">Email</option>
              <option value="sms_call">SMS / Call</option>
            </select>
            {checkoutLinks.map((link) => (
              <span
                key={`${link.label}-${link.url}`}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-xs"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#9ec9d1] no-underline hover:underline"
                >
                  {link.label}
                </a>
                <button
                  type="button"
                  className="text-[#d4af6a]"
                  onClick={() => void copyValue(link.url, link.url)}
                >
                  {copied === link.url ? "Copied ✓" : "Copy"}
                </button>
              </span>
            ))}
          </div>

          {phoneOnly ? (
            <p className="text-xs text-[#8aa0a8]">
              No recipient yet. You can still save a HEY draft and add the email there, or copy the script for a phone-only vendor.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              className="btn border border-[#d4af6a]/45 bg-emerald-600 text-white"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void runAction("save_hey_draft")}
            >
              {busy === "save_hey_draft" ? "Saving to HEY…" : "Save to HEY Drafts"}
            </button>
            {deliverable?.heyDraftUrl ? (
              <a
                href={deliverable.heyDraftUrl}
                target="_blank"
                rel="noreferrer"
                className="btn border border-emerald-300/40 bg-emerald-500/10 text-emerald-200 shadow-[0_0_20px_rgba(52,211,153,0.28)]"
              >
                Open Draft in HEY ↗
              </a>
            ) : null}
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() =>
                void copyValue(
                  "script",
                  [
                    form.channel === "email" ? `From: ${STUDIO_FOUNDER_FROM}` : "",
                    form.subject,
                    form.body,
                  ]
                    .filter(Boolean)
                    .join("\n\n"),
                )
              }
            >
              {copied === "script" ? "Copied ✓" : "Copy Text"}
            </button>
            <button
              className="rounded-full px-3 py-2 text-sm text-[#9bb0b6] hover:text-white"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void runAction("save_edits")}
            >
              {busy === "save_edits" ? "Saving…" : "Save Edits"}
            </button>
            <button
              className="rounded-full px-3 py-2 text-sm text-[#9bb0b6] hover:text-white"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void runAction("mark_sent")}
            >
              {busy === "mark_sent" ? "Logging…" : "Mark Sent"}
            </button>
          </div>
          {message ? <p className="text-sm text-[#d4af6a]">{message}</p> : null}
        </div>
      ) : (
        <p className="mt-6 text-sm leading-7 text-[#8aa0a8]">
          {exception.agentSummary || "Grok Bot is drafting. The editable review card will appear here when it is ready."}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState, type ComponentProps } from "react";
import { OutreachComposer } from "@/components/admin/OutreachComposer";
import { stripeCheckoutLinks } from "@/lib/stripe-links";
import type { AgentStatus, ExceptionItem } from "@/lib/types";

const IN_FLIGHT: AgentStatus[] = ["dispatched", "working", "saving_draft"];

function stepIndex(status?: AgentStatus) {
  if (status === "completed" || status === "saving_draft") return 4;
  if (status === "ready_for_review") return 3;
  if (status === "working" || status === "failed") return 2;
  if (status === "dispatched") return 1;
  return 0;
}

export function isAgentWorkInFlight(status?: AgentStatus) {
  return IN_FLIGHT.includes(status ?? "idle");
}

export function DraftReviewCard({
  exception,
  vendor = null,
  ...composer
}: Omit<ComponentProps<typeof OutreachComposer>, "exception" | "testIdPrefix"> & {
  exception: ExceptionItem;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const deliverable = exception.deliverable;
  const status = exception.agentStatus;
  const founding = exception.type === "founding-pitch" && Boolean(vendor);
  const showEditor = Boolean(
    deliverable || status === "ready_for_review" || status === "saving_draft" || status === "completed",
  );
  // If Grok Bot could not draft a founding pitch, Patrick can still use the Studio templates.
  const fallback = !showEditor && status === "failed" && founding;

  const finalStep =
    deliverable?.channel === "call"
      ? "Call logged"
      : deliverable?.channel === "sms" || (!deliverable && composer.queued)
        ? exception.agentSummary?.startsWith("Marked sent") ? "Marked sent" : "Queued for Quo SMS"
        : "Saved in HEY Drafts";
  const steps = ["Sent to Grok Bot", "Drafting", "Ready for Review", finalStep];
  const currentStep = stepIndex(status);
  const checkoutLinks = deliverable?.checkoutLinks?.length
    ? deliverable.checkoutLinks
    : stripeCheckoutLinks()
        .filter((link) => link.external)
        .map((link) => ({ label: link.label, url: link.href }));

  async function copyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied((current) => (current === url ? null : current)), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="mt-4">
      {showEditor || fallback ? (
        <OutreachComposer {...composer} vendor={vendor} exception={exception} testIdPrefix="focus-outreach" />
      ) : null}

      <div className={showEditor || fallback ? "mt-5 border-t border-[var(--nl-border)] pt-4" : ""}>
        <div className="flex items-center gap-2">
          {steps.map((label, index) => {
            const step = index + 1;
            const done = currentStep > step || (currentStep === 4 && step === 4 && status === "completed");
            return (
              <div
                key={label}
                className={`h-1.5 flex-1 rounded-full ${
                  done ? "bg-[var(--nl-observed)]" : currentStep === step ? "bg-[var(--nl-gold)]" : "bg-[var(--nl-border)]"
                }`}
                title={label}
              />
            );
          })}
        </div>
        <p className="mt-2 text-xs text-[var(--nl-ink-3)]">
          {status === "saving_draft"
            ? "Saving HEY Draft"
            : status === "failed"
              ? fallback ? "Grok Bot draft unavailable. Using Studio templates." : "Draft failed"
              : status === "completed" && exception.agentSummary && deliverable?.channel !== "email"
                ? exception.agentSummary
                : (steps[Math.max(0, currentStep - 1)] ?? "Waiting")}
          {isAgentWorkInFlight(status) ? " · watching live" : ""}
        </p>
        {status === "failed" && !fallback ? (
          <p className="mt-3 text-sm text-[var(--nl-attention)]">
            {exception.agentSummary || "Grok Bot could not finish this draft."}
          </p>
        ) : null}
      </div>

      {showEditor || fallback ? (
        checkoutLinks.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {checkoutLinks.map((link) => (
              <span key={`${link.label}-${link.url}`} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--nl-border)] px-2.5 py-1 text-xs">
                <a href={link.url} target="_blank" rel="noreferrer" className="text-[var(--nl-teal)] no-underline hover:underline">{link.label}</a>
                <button type="button" className="text-[var(--nl-gold-ink)]" onClick={() => void copyLink(link.url)}>
                  {copied === link.url ? "Copied ✓" : "Copy"}
                </button>
              </span>
            ))}
          </div>
        ) : null
      ) : status !== "failed" ? (
        <p className="mt-4 text-sm leading-7 text-[var(--nl-ink-2)]">
          {exception.agentSummary || "Grok Bot is drafting. The editable review card will appear here when it is ready."}
        </p>
      ) : null}
    </div>
  );
}

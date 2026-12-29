"use client";

import { useMemo, useState } from "react";
import { DecisionMakerCard } from "@/components/admin/DecisionMakerCard";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import {
  OutreachComposer,
  type OutreachComposerValue,
} from "@/components/admin/OutreachComposer";
import {
  draftEmailFromSaved,
  isOperatorSavedDraft,
  seedFocusDrawerOutreach,
} from "@/lib/drawer-outreach";
import {
  decisionMakerFromVendor,
  normalizeOutreachDeliverable,
} from "@/lib/outreach-channel";
import { stripeCheckoutLinks } from "@/lib/stripe-links";
import {
  contactFieldsFromDecisionMaker,
  decisionMakerCardFromRecord,
} from "@/lib/vendor-decision-makers";
import type { AgentStatus, ExceptionItem, Vendor } from "@/lib/types";

const STEPS = [
  "Sent to Grok Bot",
  "Drafting",
  "Ready for Review",
  "Saved in HEY Drafts",
] as const;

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
  onExceptionUpdate,
  showDecisionMaker = true,
}: {
  exception: ExceptionItem;
  vendor?: Vendor | null;
  onExceptionUpdate: (exception: ExceptionItem) => void;
  showDecisionMaker?: boolean;
}) {
  const { forVendor } = useDecisionMakers();
  const enrichment = vendor ? forVendor(vendor) : null;
  const savedDraftMeta = useMemo(
    () => ({
      channel: exception.deliverable?.channel,
      to: exception.deliverable?.to,
      subject: exception.deliverable?.subject,
      body: exception.deliverable?.body,
      heyDraftUrl: exception.deliverable?.heyDraftUrl ?? null,
      heyDraftId: exception.deliverable?.heyDraftId ?? null,
      operatorSaved: exception.deliverable?.operatorSaved === true,
      updatedAt: exception.deliverable?.updatedAt ?? null,
    }),
    [exception.deliverable],
  );
  const draftEmail = draftEmailFromSaved(savedDraftMeta);
  const contactFields = contactFieldsFromDecisionMaker(
    enrichment,
    vendor,
    draftEmail,
  );
  const normalized = useMemo(
    () =>
      normalizeOutreachDeliverable(exception.deliverable, {
        email: contactFields.email ?? vendor?.email,
        phone: contactFields.phone ?? vendor?.phone,
        phoneHref: vendor?.phoneHref,
        decisionMakerName: contactFields.decisionMakerName,
        decisionMakerTitle: contactFields.decisionMakerTitle,
        decisionMakerEmail: contactFields.decisionMakerEmail,
        decisionMakerPhone: contactFields.decisionMakerPhone,
      }),
    [
      exception.deliverable,
      contactFields.email,
      contactFields.phone,
      contactFields.decisionMakerName,
      contactFields.decisionMakerTitle,
      contactFields.decisionMakerEmail,
      contactFields.decisionMakerPhone,
      vendor?.email,
      vendor?.phone,
      vendor?.phoneHref,
    ],
  );

  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const deliverable = exception.deliverable;
  const fallbackVendor = useMemo<Vendor>(
    () => ({
      id: exception.entityId,
      slug: exception.entityId,
      name: exception.entityLabel,
      displayName: exception.entityLabel,
      category: "Uncategorized",
      services: [],
      website: null,
      phone: isPhoneFallback(normalized.to) ? normalized.to : null,
      phoneHref: null,
      email: normalized.to.includes("@") ? normalized.to : null,
      address: null,
      serviceArea: null,
      hours: null,
      founded: null,
      license: null,
      blurb: "",
      listingTier: "basic",
      preferred: false,
      claimed: false,
      pipelineStage: "researched",
      mrr: 0,
      verifiedLicense: false,
    }),
    [exception.entityId, exception.entityLabel, normalized.to],
  );
  const decisionMaker = enrichment
    ? decisionMakerCardFromRecord(enrichment, vendor ?? fallbackVendor, {
        draftEmail,
      })
    : decisionMakerFromVendor(vendor ?? fallbackVendor);

  // Focus drawer seed path: keep operator-saved drafts; otherwise match Vendors
  // via the shared resolver (including email on a saved draft `to`).
  const initialDraft = useMemo<OutreachComposerValue>(() => {
    const operatorSaved = isOperatorSavedDraft({
      ...savedDraftMeta,
      heyDraftUrl: deliverable?.heyDraftUrl ?? savedDraftMeta.heyDraftUrl,
    });
    const seeded = seedFocusDrawerOutreach(
      vendor ?? fallbackVendor,
      enrichment,
      {
        channel: normalized.channel,
        to: normalized.to,
        subject: normalized.subject,
        body: normalized.body,
        heyDraftUrl: deliverable?.heyDraftUrl ?? null,
        heyDraftId: deliverable?.heyDraftId ?? null,
        operatorSaved,
        updatedAt: deliverable?.updatedAt ?? null,
      },
    );
    return {
      channel: seeded.channel,
      to: seeded.to,
      subject: seeded.subject,
      body: seeded.body,
      operatorSaved: seeded.keptSavedDraft,
    };
  }, [
    enrichment,
    vendor,
    fallbackVendor,
    normalized.channel,
    normalized.to,
    normalized.subject,
    normalized.body,
    deliverable?.heyDraftUrl,
    deliverable?.heyDraftId,
    deliverable?.updatedAt,
    savedDraftMeta,
  ]);

  const checkoutLinks = deliverable?.checkoutLinks?.length
    ? deliverable.checkoutLinks
    : stripeCheckoutLinks()
        .filter((link) => link.external)
        .map((link) => ({ label: link.label, url: link.href }));
  const currentStep = stepIndex(exception.agentStatus);
  const showEditor = Boolean(
    deliverable ||
      exception.agentStatus === "ready_for_review" ||
      exception.agentStatus === "saving_draft" ||
      exception.agentStatus === "completed",
  );
  const working = isAgentWorkInFlight(exception.agentStatus);

  async function runAction(
    action: "save_edits" | "save_hey_draft" | "mark_sent" | "approve_sms",
    value: OutreachComposerValue,
  ) {
    const apiAction =
      action === "approve_sms" ? "save_edits" : action;
    setBusy(action === "approve_sms" ? "approve_sms" : action);
    setMessage("");
    try {
      const response = await fetch("/api/deliverables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exceptionId: exception.id,
          action: apiAction,
          deliverable: {
            channel: value.channel,
            to: value.to,
            subject: value.channel === "email" ? value.subject : "",
            body: value.body,
          },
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
      }
      if (!response.ok || data.ok === false) {
        setMessage(data.webhook?.reason || data.error || "Could not update that draft.");
        return;
      }
      if (action === "save_edits" || action === "approve_sms") {
        setMessage(
          action === "approve_sms"
            ? "Quo SMS draft approved and saved."
            : "Edits saved.",
        );
      }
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
      {showDecisionMaker ? (
        <DecisionMakerCard model={decisionMaker} testId="focus-decision-maker-card" />
      ) : null}

      <div className={`${showDecisionMaker ? "mt-6" : ""} flex items-center gap-2`}>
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
                  done
                    ? "bg-emerald-400/80"
                    : active
                      ? "bg-[var(--nl-gold)]"
                      : "bg-[var(--nl-border)]"
                }`}
                title={label}
              />
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--nl-ink-3)]">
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
          <OutreachComposer
            vendor={vendor}
            enrichment={enrichment}
            initial={initialDraft}
            busy={busy}
            message={message}
            heyDraftUrl={deliverable?.heyDraftUrl ?? null}
            testIdPrefix="focus-outreach"
            onSaveHeyDraft={(value) => void runAction("save_hey_draft", value)}
            onApproveSms={(value) => void runAction("approve_sms", value)}
            onQueueSms={(value) => void runAction("approve_sms", value)}
            onSaveEdits={(value) => void runAction("save_edits", value)}
            onMarkSent={(value) => void runAction("mark_sent", value)}
          />

          {checkoutLinks.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {checkoutLinks.map((link) => (
                <a
                  key={`${link.label}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center rounded-full border border-[var(--nl-border)] px-2.5 py-1 text-xs text-[var(--nl-teal)] no-underline hover:underline"
                >
                  {link.label}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-6 text-sm leading-7 text-[var(--nl-ink-3)]">
          {exception.agentSummary ||
            "Grok Bot is drafting. The editable review card will appear here when it is ready."}
        </p>
      )}
    </div>
  );
}

function isPhoneFallback(value: string) {
  return Boolean(value) && !value.includes("@") && (value.match(/\d/g)?.length ?? 0) >= 7;
}

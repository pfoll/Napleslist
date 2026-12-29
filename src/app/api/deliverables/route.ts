import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import {
  isEmailRecipient,
  isPhoneLike,
  normalizeOutreachDeliverable,
} from "@/lib/outreach-channel";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import {
  addInteraction,
  getException,
  getVendorById,
  saveDeliverableEdits,
  updateAgentStatus,
} from "@/lib/store";

const schema = z.object({
  exceptionId: z.string().min(1),
  action: z.enum(["save_edits", "save_hey_draft", "mark_sent"]),
  deliverable: z.object({
    channel: z.enum(["email", "sms", "call", "sms_call"]),
    to: z.string(),
    subject: z.string(),
    body: z.string(),
  }),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid deliverable" }, { status: 400 });
  }

  const exception = await getException(parsed.data.exceptionId);
  if (!exception) {
    return NextResponse.json({ error: "Exception not found" }, { status: 404 });
  }

  const linked = await getVendorById(exception.entityId);
  const input = parsed.data.deliverable;
  if (
    input.channel === "email" &&
    (isPhoneLike(input.to) ||
      (linked && !isEmailRecipient(input.to)))
  ) {
    return NextResponse.json({ error: "Email drafts need a valid email address" }, { status: 400 });
  }
  const sanitized = normalizeOutreachDeliverable(
    input,
    linked,
    exception.type === "founding-pitch",
    exception.type === "editorial",
  );
  parsed.data.deliverable = {
    channel: sanitized.channel,
    to: sanitized.to,
    subject: sanitized.subject,
    body: sanitized.body,
  };
  const deliverable = { ...parsed.data.deliverable, channelLocked: true };

  try {
    if (parsed.data.action === "save_edits") {
      const saved = await saveDeliverableEdits({
        exceptionId: parsed.data.exceptionId,
        deliverable,
        agentSummary: "Draft edits saved in Studio",
      });
      return NextResponse.json({ ok: true, ...saved });
    }

    if (parsed.data.action === "save_hey_draft") {
      if (deliverable.channel !== "email") {
        return NextResponse.json({ error: "Only email drafts can be saved to HEY" }, { status: 400 });
      }
      const saved = await saveDeliverableEdits({
        exceptionId: parsed.data.exceptionId,
        deliverable,
        agentStatus: "saving_draft",
        agentSummary: "Saving draft to HEY",
      });
      const vendor = await getVendorById(saved.exception.entityId);
      const webhook = await sendGrokWebhook({
        eventType: "save_hey_draft",
        exceptionId: saved.exception.id,
        vendorId: vendor?.id ?? saved.exception.entityId,
        vendorName: vendor?.displayName ?? saved.exception.entityLabel,
        category: vendor?.category ?? null,
        reasonCode: saved.exception.reasonCode,
        actionTaken: "save_hey_draft",
        note: parsed.data.deliverable.subject,
        recommendedAction: "Run hey compose --draft and post heyDraftUrl back to /api/agent-callback",
        ruleText: null,
        to: parsed.data.deliverable.to,
        from: STUDIO_FOUNDER_FROM,
        subject: parsed.data.deliverable.subject,
        body: parsed.data.deliverable.body,
        timestamp: new Date().toISOString(),
      });
      if (!webhook.ok) {
        const failed = await updateAgentStatus({
          exceptionId: saved.exception.id,
          decisionId: saved.decision?.id,
          agentStatus: "failed",
          agentSummary: webhook.reason,
        });
        return NextResponse.json({
          ok: false,
          exception: failed.exception ?? saved.exception,
          decision: failed.decision ?? saved.decision,
          webhook,
        });
      }
      return NextResponse.json({
        ok: true,
        exception: saved.exception,
        decision: saved.decision,
        webhook,
      });
    }

    const saved = await saveDeliverableEdits({
      exceptionId: parsed.data.exceptionId,
      deliverable,
      agentStatus: "completed",
      agentSummary: "Marked sent and logged in Calls & Emails",
    });
    const vendor = await getVendorById(saved.exception.entityId);
    const rawChannel = parsed.data.deliverable.channel;
    const channel =
      rawChannel === "email"
        ? "email"
        : rawChannel === "call"
          ? "phone_call"
          : "sms";
    const recipient = parsed.data.deliverable.to.trim() || "no recipient on file";
    const subjectNote =
      rawChannel === "email" && parsed.data.deliverable.subject.trim()
        ? parsed.data.deliverable.subject.trim()
        : "";
    const interaction = await addInteraction({
      id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      vendorId: vendor?.id ?? saved.exception.entityId,
      vendorName: vendor?.displayName ?? saved.exception.entityLabel,
      category: vendor?.category ?? "Uncategorized",
      channel,
      direction: "outbound",
      outcome: "no_answer",
      summary: `Marked sent from Studio to ${recipient}.${subjectNote ? ` ${subjectNote}` : ""}`.trim(),
      lessonLearned: "",
      nextStepDate: null,
      createdAt: new Date().toISOString(),
    });
    const webhook = await sendGrokWebhook({
      eventType: "interaction_logged",
      exceptionId: saved.exception.id,
      vendorId: interaction.vendorId,
      vendorName: interaction.vendorName,
      category: interaction.category,
      reasonCode: saved.exception.reasonCode,
      actionTaken: `${interaction.channel}:${interaction.outcome}`,
      note: interaction.summary,
      recommendedAction: null,
      ruleText: null,
      timestamp: interaction.createdAt,
    });
    return NextResponse.json({
      ok: true,
      exception: saved.exception,
      decision: saved.decision,
      interaction,
      webhook,
    });
  } catch {
    return NextResponse.json({ error: "Exception not found" }, { status: 404 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { addInteraction, getVendorById, updateAgentStatus } from "@/lib/store";

const deliverableSchema = z.object({
  channel: z.enum(["email", "sms", "call", "sms_call"]).optional(),
  to: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
  checkoutLinks: z
    .array(
      z.object({
        label: z.string().min(1),
        url: z.string().min(1),
      }),
    )
    .optional(),
  heyDraftUrl: z.string().nullable().optional(),
  heyDraftId: z.string().nullable().optional(),
  updatedAt: z.string().optional(),
});

const schema = z.object({
  exceptionId: z.string().optional(),
  decisionId: z.string().optional(),
  agentStatus: z
    .enum([
      "idle",
      "dispatched",
      "working",
      "ready_for_review",
      "saving_draft",
      "completed",
      "failed",
    ])
    .optional(),
  agentSummary: z.string().optional(),
  deliverable: deliverableSchema.optional(),
  interaction: z
    .object({
      vendorId: z.string().min(1),
      vendorName: z.string().optional(),
      category: z.string().optional(),
      channel: z.enum(["phone_call", "email", "sms", "in_person", "voicemail"]),
      direction: z.enum(["outbound", "inbound"]),
      outcome: z.enum([
        "interested",
        "booked_followup",
        "closed_won",
        "price_objection",
        "no_answer",
        "not_interested",
      ]),
      summary: z.string().min(1),
      lessonLearned: z.string().optional(),
      nextStepDate: z.string().nullable().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid callback" }, { status: 400 });
  }

  let agent = null;
  const canWriteAgent =
    Boolean(parsed.data.exceptionId || parsed.data.decisionId) &&
    Boolean(
      parsed.data.agentStatus ||
        parsed.data.agentSummary !== undefined ||
        parsed.data.deliverable,
    );
  if (canWriteAgent) {
    agent = await updateAgentStatus({
      exceptionId: parsed.data.exceptionId,
      decisionId: parsed.data.decisionId,
      agentStatus: parsed.data.agentStatus,
      agentSummary: parsed.data.agentSummary,
      deliverable: parsed.data.deliverable,
    });
  }

  let interaction = null;
  if (parsed.data.interaction) {
    const vendor = await getVendorById(parsed.data.interaction.vendorId);
    interaction = await addInteraction({
      id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      vendorId: parsed.data.interaction.vendorId,
      vendorName:
        parsed.data.interaction.vendorName ??
        vendor?.displayName ??
        parsed.data.interaction.vendorId,
      category:
        parsed.data.interaction.category ?? vendor?.category ?? "Uncategorized",
      channel: parsed.data.interaction.channel,
      direction: parsed.data.interaction.direction,
      outcome: parsed.data.interaction.outcome,
      summary: parsed.data.interaction.summary,
      lessonLearned: parsed.data.interaction.lessonLearned ?? "",
      nextStepDate: parsed.data.interaction.nextStepDate ?? null,
      createdAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({ ok: true, agent, interaction });
}

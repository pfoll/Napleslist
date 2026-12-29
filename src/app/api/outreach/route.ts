import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import {
  SMS_CHAR_LIMIT,
  cleanOutreachCopy,
  countSmsSegments,
  isPhoneLike,
  stripEmDashes,
} from "@/lib/outreach-channel";
import { getException, getVendorById, logCallOutcome, queueSmsDraft } from "@/lib/store";

const base = {
  vendorId: z.string().trim().min(1),
  exceptionId: z.string().trim().min(1).optional(),
  to: z.string().trim().min(1).max(40),
  body: z.string().max(5000),
};

const schema = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("queue_sms") }),
  z.object({
    ...base,
    action: z.literal("log_call"),
    outcome: z.enum([
      "interested",
      "booked_followup",
      "closed_won",
      "price_objection",
      "no_answer",
      "not_interested",
    ]),
    voicemail: z.boolean().default(false),
    note: z.string().trim().max(1000).default(""),
  }),
]);

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid outreach request" }, { status: 400 });
  }
  const data = parsed.data;
  const vendor = await getVendorById(data.vendorId);
  const exception = data.exceptionId ? await getException(data.exceptionId) : undefined;
  if ((!vendor && !exception) || (data.exceptionId && exception?.entityId !== data.vendorId)) {
    return NextResponse.json({ error: "Vendor or action not found" }, { status: 404 });
  }
  const vanity = Boolean(vendor?.phoneHref) && vendor?.phone?.trim() === data.to;
  if (!isPhoneLike(data.to) && !vanity) {
    return NextResponse.json({ error: "A phone number is required" }, { status: 400 });
  }
  const vendorName = vendor?.displayName ?? exception!.entityLabel;
  const body = cleanOutreachCopy(data.body).trim();

  if (data.action === "queue_sms") {
    if (!body || countSmsSegments(body).overLimit) {
      return NextResponse.json(
        { error: `SMS copy must be between 1 and ${SMS_CHAR_LIMIT} characters` },
        { status: 400 },
      );
    }
    const queued = await queueSmsDraft({
      vendorId: data.vendorId,
      vendorName,
      exceptionId: exception?.id ?? null,
      to: data.to,
      body,
    });
    return NextResponse.json({ ok: true, sent: false, ...queued });
  }

  const note = stripEmDashes(data.note).trim();
  const result = await logCallOutcome({
    exceptionId: exception?.id ?? null,
    script: body,
    to: data.to,
    interaction: {
      id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      vendorId: data.vendorId,
      vendorName,
      category: vendor?.category ?? "Uncategorized",
      channel: data.voicemail ? "voicemail" : "phone_call",
      direction: "outbound",
      outcome: data.outcome,
      summary: `Quo call to ${data.to}: ${data.voicemail ? "voicemail" : data.outcome.replaceAll("_", " ")}.${note ? ` ${note}` : ""}`,
      lessonLearned: note,
      nextStepDate: null,
      createdAt: new Date().toISOString(),
    },
  });
  await sendGrokWebhook({
    eventType: "interaction_logged",
    exceptionId: exception?.id ?? null,
    vendorId: data.vendorId,
    vendorName,
    category: result.interaction.category,
    reasonCode: exception?.reasonCode ?? null,
    actionTaken: `${result.interaction.channel}:${result.interaction.outcome}`,
    note: result.interaction.summary,
    recommendedAction: note || null,
    ruleText: null,
    timestamp: result.interaction.createdAt,
  });
  return NextResponse.json({ ok: true, ...result });
}

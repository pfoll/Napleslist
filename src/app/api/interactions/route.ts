import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import {
  addInteraction,
  conversionSignals,
  getVendorById,
  listInteractions,
} from "@/lib/store";

const schema = z.object({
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
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    interactions: await listInteractions(),
    conversion: await conversionSignals(),
  });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid interaction" }, { status: 400 });
  }
  const vendor = await getVendorById(parsed.data.vendorId);
  const interaction = await addInteraction({
    id: `int-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    vendorId: parsed.data.vendorId,
    vendorName: parsed.data.vendorName ?? vendor?.displayName ?? parsed.data.vendorId,
    category: parsed.data.category ?? vendor?.category ?? "Uncategorized",
    channel: parsed.data.channel,
    direction: parsed.data.direction,
    outcome: parsed.data.outcome,
    summary: parsed.data.summary,
    lessonLearned: parsed.data.lessonLearned ?? "",
    nextStepDate: parsed.data.nextStepDate ?? null,
    createdAt: new Date().toISOString(),
  });
  const webhook = await sendGrokWebhook({
    eventType: "interaction_logged",
    exceptionId: null,
    vendorId: interaction.vendorId,
    vendorName: interaction.vendorName,
    category: interaction.category,
    reasonCode: null,
    actionTaken: `${interaction.channel}:${interaction.outcome}`,
    note: interaction.summary,
    recommendedAction: interaction.lessonLearned || null,
    ruleText: null,
    timestamp: interaction.createdAt,
  });
  return NextResponse.json({
    interaction,
    conversion: await conversionSignals(),
    webhook,
  });
}

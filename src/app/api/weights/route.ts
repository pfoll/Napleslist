import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import { getWeights, saveWeights } from "@/lib/store";
import { DEFAULT_WEIGHTS } from "@/lib/triage-scoring";

const schema = z.object({
  revenue: z.number(),
  trust: z.number(),
  sla: z.number(),
  conversion: z.number(),
  scarcity: z.number(),
  effort: z.number(),
  demandRadar: z.number().optional(),
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    weights: await getWeights(),
    defaults: DEFAULT_WEIGHTS,
  });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid weights" }, { status: 400 });
  }
  const weights = await saveWeights({
    ...DEFAULT_WEIGHTS,
    ...parsed.data,
    demandRadar: parsed.data.demandRadar ?? DEFAULT_WEIGHTS.demandRadar,
  });
  const webhook = await sendGrokWebhook({
    eventType: "weights_updated",
    exceptionId: null,
    vendorId: null,
    vendorName: null,
    category: null,
    reasonCode: null,
    actionTaken: "weights_updated",
    note: JSON.stringify(weights),
    recommendedAction: null,
    ruleText: null,
  });
  return NextResponse.json({ weights, webhook });
}

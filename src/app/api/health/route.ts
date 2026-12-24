import { NextResponse } from "next/server";
import { REVENUE_GOAL } from "@/config/pricing";
import { grokWebhookReady } from "@/lib/grok-webhook";
import { conversionSignals, revenueSummary, storageStatus } from "@/lib/store";

export async function GET() {
  const summary = await revenueSummary();
  const storage = storageStatus();
  return NextResponse.json({
    ok: true,
    app: "napleslist",
    ...summary,
    goalMonthly: REVENUE_GOAL.monthly,
    goalBiweekly: REVENUE_GOAL.biweekly,
    storage,
    grokWebhookConfigured: grokWebhookReady(),
    conversion: await conversionSignals(),
  });
}

import { NextResponse } from "next/server";
import { REVENUE_GOAL } from "@/config/pricing";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { grokWebhookReady } from "@/lib/grok-webhook";
import { conversionSignals, revenueSummary, storageStatus } from "@/lib/store";
import {
  stripeLinksConfiguredCount,
  stripeWebhookConfigured,
} from "@/lib/stripe-links";

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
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
    stripeConfigured: stripeWebhookConfigured(),
    stripeLinksConfigured: stripeLinksConfiguredCount(),
    conversion: await conversionSignals(),
  });
}

import { NextResponse } from "next/server";
import { REVENUE_GOAL } from "@/config/pricing";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { getStorageAvailability } from "@/lib/blob-access";
import { grokWebhookReady } from "@/lib/grok-webhook";
import {
  conversionSignals,
  isStorageUnavailableError,
  revenueSummary,
  storageAvailable,
  storageStatus,
} from "@/lib/store";
import { storageUnavailableResponse } from "@/lib/storage-http";
import {
  stripeLinksConfiguredCount,
  stripeWebhookConfigured,
} from "@/lib/stripe-links";

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const storage = storageStatus();
  const available = storageAvailable();
  if (!available) {
    const availability = getStorageAvailability();
    return NextResponse.json(
      {
        ok: false,
        app: "napleslist",
        storageAvailable: false,
        storage,
        lastErrorClass: availability.lastErrorClass,
        grokWebhookConfigured: grokWebhookReady(),
        stripeConfigured: stripeWebhookConfigured(),
        stripeLinksConfigured: stripeLinksConfiguredCount(),
      },
      { status: 503 },
    );
  }

  try {
    const summary = await revenueSummary();
    return NextResponse.json({
      ok: true,
      app: "napleslist",
      storageAvailable: true,
      ...summary,
      goalMonthly: REVENUE_GOAL.monthly,
      goalBiweekly: REVENUE_GOAL.biweekly,
      storage,
      grokWebhookConfigured: grokWebhookReady(),
      stripeConfigured: stripeWebhookConfigured(),
      stripeLinksConfigured: stripeLinksConfiguredCount(),
      conversion: await conversionSignals(),
    });
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      return storageUnavailableResponse(error);
    }
    throw error;
  }
}

import { NextResponse } from "next/server";
import {
  authorizeCronOrSync,
  cronOrSyncSecretConfigured,
} from "@/lib/ops-sync-auth";
import { runStripeReconcile } from "@/lib/stripe-reconcile";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Daily Stripe → Upstash reconciliation. Auth: Bearer CRON_SECRET or
 * OPS_SYNC_SECRET (or x-cron-secret). Without STRIPE_RESTRICTED_KEY the job
 * no-ops and reports not_configured.
 */
async function handle(request: Request) {
  setOpsUsageRoute("/api/cron/stripe-reconcile");
  try {
    if (!cronOrSyncSecretConfigured()) {
      return NextResponse.json(
        { error: "CRON_SECRET or OPS_SYNC_SECRET is not configured" },
        { status: 503 },
      );
    }
    if (!authorizeCronOrSync(request)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const report = await runStripeReconcile();
    const status =
      report.status === "storage_unavailable"
        ? 503
        : report.status === "stripe_error"
          ? 502
          : 200;
    return NextResponse.json({ ok: report.status === "ok" || report.status === "not_configured", report }, { status });
  } finally {
    setOpsUsageRoute(null);
  }
}

export async function GET(request: Request) {
  return handle(request);
}
import { NextResponse } from "next/server";
import {
  authorizeCronOrSync,
  cronOrSyncSecretConfigured,
} from "@/lib/ops-sync-auth";
import {
  createRedisIndexNowStorage,
  isIndexNowProductionEnv,
  loadIndexNowSitemapUrls,
  runIndexNowJob,
} from "@/lib/indexnow";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handle(request: Request) {
  setOpsUsageRoute("/api/cron/indexnow");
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

    if (!isIndexNowProductionEnv()) {
      return NextResponse.json({
        ok: true,
        submitted: 0,
        skipped: "not_production",
      });
    }

    const storage = await createRedisIndexNowStorage();
    if (!storage) {
      return NextResponse.json({
        ok: true,
        submitted: 0,
        skipped: "redis_unavailable",
      });
    }

    const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
    const currentUrls = await loadIndexNowSitemapUrls();
    const result = await runIndexNowJob({
      storage,
      currentUrls,
      dryRun,
    });

    const status = result.skipped === "lock" ? 409 : 200;
    return NextResponse.json(result, { status });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        submitted: 0,
        detail: error instanceof Error ? error.message : "indexnow_error",
      },
      { status: 200 },
    );
  } finally {
    setOpsUsageRoute(null);
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}

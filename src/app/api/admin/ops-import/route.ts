import { NextResponse } from "next/server";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  authorizeOpsSync,
  opsSyncSecretConfigured,
} from "@/lib/ops-sync-auth";
import {
  commitOpsImport,
  isOpsSyncRateLimited,
  logOpsSync,
  parseOpsBundle,
  planOpsImport,
} from "@/lib/ops-sync";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";

/**
 * Admin ops import. Auth: Authorization Bearer OPS_SYNC_SECRET only
 * (never the Studio admin cookie). Default dry-run; ?commit=1 writes;
 * refuses non-empty overwrite unless &force=1.
 */
export async function POST(request: Request) {
  setOpsUsageRoute("/api/admin/ops-import");
  try {
    if (!opsSyncSecretConfigured()) {
      return NextResponse.json(
        { error: "OPS_SYNC_SECRET is not configured" },
        { status: 503 },
      );
    }
    if (!authorizeOpsSync(request)) {
      logOpsSync("import_unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (isOpsSyncRateLimited()) {
      logOpsSync("import_rate_limited");
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }

    const url = new URL(request.url);
    const commit = url.searchParams.get("commit") === "1";
    const force = url.searchParams.get("force") === "1";
    const mergeParam = url.searchParams.get("merge");
    const merge = mergeParam === "upsert" ? "upsert" : mergeParam === "1";

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const parsed = parseOpsBundle(body);
    if (!parsed.bundle) {
      logOpsSync("import_invalid", { error: parsed.error });
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const plan = await planOpsImport(parsed.bundle, { commit, force, merge });
    logOpsSync("import_plan", {
      dryRun: plan.dryRun,
      force: plan.force,
      keys: plan.keys.map((item) => ({
        key: item.key,
        ok: item.ok,
        recordCount: item.recordCount,
        existingNonEmpty: item.existingNonEmpty,
        errorCount: item.errors.length,
      })),
    });

    if (commit) {
      if (!plan.canCommit) {
        return NextResponse.json(
          { error: "Import refused", plan },
          { status: 409 },
        );
      }
      await commitOpsImport(parsed.bundle, plan);
      logOpsSync("import_committed", {
        keys: plan.keys.map((item) => item.key),
      });
      return NextResponse.json({ ok: true, committed: true, plan });
    }

    return NextResponse.json({ ok: true, committed: false, plan });
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      logOpsSync("import_storage_unavailable");
      return NextResponse.json(
        { error: "Storage unavailable" },
        { status: 503 },
      );
    }
    throw error;
  } finally {
    setOpsUsageRoute(null);
  }
}

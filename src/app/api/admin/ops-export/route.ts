import { NextResponse } from "next/server";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  authorizeOpsSync,
  opsSyncSecretConfigured,
} from "@/lib/ops-sync-auth";
import {
  exportOpsBundle,
  isOpsSyncRateLimited,
  logOpsSync,
} from "@/lib/ops-sync";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";

/**
 * Nightly ops export. Auth: Authorization Bearer OPS_SYNC_SECRET only.
 * Returns the full uncompressed JSON bundle plus per-key counts.
 */
export async function GET(request: Request) {
  setOpsUsageRoute("/api/admin/ops-export");
  try {
    if (!opsSyncSecretConfigured()) {
      return NextResponse.json(
        { error: "OPS_SYNC_SECRET is not configured" },
        { status: 503 },
      );
    }
    if (!authorizeOpsSync(request)) {
      logOpsSync("export_unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (isOpsSyncRateLimited()) {
      logOpsSync("export_rate_limited");
      return NextResponse.json({ error: "Rate limited" }, { status: 429 });
    }

    const { bundle, counts } = await exportOpsBundle();
    logOpsSync("export_ok", { counts });
    return NextResponse.json({
      ok: true,
      exportedAt: new Date().toISOString(),
      counts,
      bundle,
    });
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      logOpsSync("export_storage_unavailable");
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

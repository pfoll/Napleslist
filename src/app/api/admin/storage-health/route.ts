import { NextResponse } from "next/server";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { getOpsStorageHealth } from "@/lib/blob-access";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";

/**
 * Read-only ops storage probe. Uses at most one list (or one head fallback)
 * per 60s TTL window. Never writes. Includes today/yesterday/MTD usage when
 * Upstash is configured.
 */
export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  setOpsUsageRoute("/api/admin/storage-health");
  try {
    const health = await getOpsStorageHealth();
    return NextResponse.json({
      ok: health.storageAvailable,
      storageAvailable: health.storageAvailable,
      state: health.state,
      backendId: health.backendId,
      lastErrorClass: health.lastErrorClass,
      lastErrorMessage: health.lastErrorMessage,
      checkedAt: health.checkedAt,
      fromCache: health.fromCache,
      keys: health.keys,
      usage: health.usage,
      stripeReconcile: health.stripeReconcile,
    });
  } finally {
    setOpsUsageRoute(null);
  }
}

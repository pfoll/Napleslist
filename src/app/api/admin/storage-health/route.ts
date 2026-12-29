import { NextResponse } from "next/server";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { getOpsStorageHealth } from "@/lib/blob-access";

export const runtime = "nodejs";

/**
 * Read-only ops storage probe. Uses at most one list (or one head fallback)
 * per 60s TTL window. Never writes.
 */
export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const health = await getOpsStorageHealth();
  return NextResponse.json({
    ok: health.storageAvailable,
    storageAvailable: health.storageAvailable,
    state: health.state,
    lastErrorClass: health.lastErrorClass,
    lastErrorMessage: health.lastErrorMessage,
    checkedAt: health.checkedAt,
    fromCache: health.fromCache,
    keys: health.keys,
  });
}

import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { loadMarketSignalContext } from "@/lib/demand-radar-ops";
import { activeFocusExceptions } from "@/lib/outreach-park";
import { getWeights, listExceptions, listVendors } from "@/lib/store";
import { todayIso } from "@/lib/studio-dates";
import { attachVendorMarketContext, rankExceptions } from "@/lib/triage-scoring";

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const weights = await getWeights();
    const [exceptions, vendors, market] = await Promise.all([
      listExceptions(),
      listVendors(),
      loadMarketSignalContext(),
    ]);
    const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
    const visible = activeFocusExceptions(exceptions, vendors, todayIso());
    const ranked = rankExceptions(
      visible.map((exception) =>
        attachVendorMarketContext(exception, vendorsById.get(exception.entityId)),
      ),
      weights,
      {},
      market,
    );
    return NextResponse.json({
      exceptions: ranked.map(({ exception, priority }) => ({
        ...exception,
        priority,
      })),
      weights,
      market,
    });
  });
}

import { NextResponse } from "next/server";
import { loadMarketSignalContext } from "@/lib/demand-radar-ops";
import { getWeights, listExceptions, listVendors } from "@/lib/store";
import { attachVendorMarketContext, rankExceptions } from "@/lib/triage-scoring";

export async function GET() {
  const weights = await getWeights();
  const [exceptions, vendors, market] = await Promise.all([
    listExceptions(),
    listVendors(),
    loadMarketSignalContext(),
  ]);
  const vendorsById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
  const ranked = rankExceptions(
    exceptions.map((exception) => attachVendorMarketContext(exception, vendorsById.get(exception.entityId))),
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
}

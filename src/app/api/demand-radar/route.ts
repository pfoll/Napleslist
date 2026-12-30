import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { parseDemandRadarMatrix } from "@/lib/demand-radar";
import { loadEnrichedDemandRadar, persistDemandRadar } from "@/lib/demand-radar-ops";

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () =>
    NextResponse.json(await loadEnrichedDemandRadar()),
  );
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    try {
      const matrix = parseDemandRadarMatrix(body);
      await persistDemandRadar(matrix);
      return NextResponse.json(await loadEnrichedDemandRadar());
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Invalid Demand Radar payload",
        },
        { status: 400 },
      );
    }
  });
}

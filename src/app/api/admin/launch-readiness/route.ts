import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  isLaunchReadinessGateId,
  isLaunchReadinessToolId,
} from "@/lib/launch-readiness";
import {
  loadLaunchReadinessSnapshot,
  toggleLaunchReadiness,
} from "@/lib/launch-readiness-store";

const toggleSchema = z.object({
  action: z.enum(["mark-done", "reopen"]),
  gateId: z.string().trim().min(1),
  toolId: z.string().trim().min(1).optional(),
  note: z.string().trim().max(180).optional(),
});

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () =>
    NextResponse.json(await loadLaunchReadinessSnapshot()),
  );
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid launch readiness toggle" },
        { status: 400 },
      );
    }
    if (!isLaunchReadinessGateId(parsed.data.gateId)) {
      return NextResponse.json(
        { error: "Unknown launch readiness gate" },
        { status: 400 },
      );
    }
    if (parsed.data.toolId && !isLaunchReadinessToolId(parsed.data.toolId)) {
      return NextResponse.json(
        { error: "Unknown launch readiness tool" },
        { status: 400 },
      );
    }
    if (
      parsed.data.gateId !== "connect-tools" &&
      parsed.data.gateId !== "stripe-smoke"
    ) {
      return NextResponse.json(
        { error: "Directory checks update from live vendor records" },
        { status: 400 },
      );
    }
    const toolId =
      parsed.data.toolId && isLaunchReadinessToolId(parsed.data.toolId)
        ? parsed.data.toolId
        : undefined;
    const snapshot = await toggleLaunchReadiness({
      action: parsed.data.action,
      gateId: parsed.data.gateId,
      toolId,
      note: parsed.data.note,
    });
    return NextResponse.json(snapshot);
  });
}

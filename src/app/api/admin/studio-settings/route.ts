import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  OpsStoreCompareAndSetConflictError,
  updateStudioOpsSettings,
} from "@/lib/store";

const schema = z.object({
  quoA2pSmsApproved: z.boolean(),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings" }, { status: 400 });
  }
  try {
    const settings = await updateStudioOpsSettings({
      quoA2pSmsApproved: parsed.data.quoA2pSmsApproved,
    });
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof OpsStoreCompareAndSetConflictError) {
      return NextResponse.json({ error: "Conflict" }, { status: 409 });
    }
    if (isStorageUnavailableError(error)) {
      return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
    }
    throw error;
  }
}

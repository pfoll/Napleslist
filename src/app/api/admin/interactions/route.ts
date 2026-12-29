import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { isStorageUnavailableError } from "@/lib/blob-access";
import { OpsStoreCompareAndSetConflictError, deleteInteraction } from "@/lib/store";

const schema = z.object({
  interactionId: z.string().min(1),
});

export async function DELETE(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid interaction" }, { status: 400 });
  }
  try {
    const removed = await deleteInteraction(parsed.data.interactionId);
    if (!removed) {
      return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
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

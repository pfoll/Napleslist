import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  OpsStoreCompareAndSetConflictError,
  updateInteractionFollowUp,
} from "@/lib/store";
import { todayIso } from "@/lib/studio-dates";
import { snoozeFollowUpDate } from "@/lib/studio-today";
import { isStorageUnavailableError } from "@/lib/blob-access";

const schema = z.object({
  interactionId: z.string().min(1),
  submissionId: z.string().min(1),
  action: z.enum(["snooze", "complete"]),
  snooze: z.enum(["1d", "3d", "1w", "custom"]).optional(),
  customDate: z.string().optional(),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid follow-up action" }, { status: 400 });
  }
  const today = todayIso();
  try {
    if (parsed.data.action === "complete") {
      const updated = await updateInteractionFollowUp({
        interactionId: parsed.data.interactionId,
        submissionId: parsed.data.submissionId,
        followUpCompletedAt: new Date().toISOString(),
        followUpSnoozedUntil: null,
      });
      if (!updated) {
        return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
      }
      return NextResponse.json({ interaction: updated });
    }
    const snooze = parsed.data.snooze ?? "1d";
    const until = snoozeFollowUpDate(today, snooze, parsed.data.customDate);
    const updated = await updateInteractionFollowUp({
      interactionId: parsed.data.interactionId,
      submissionId: parsed.data.submissionId,
      followUpSnoozedUntil: until,
      nextStepDate: until,
    });
    if (!updated) {
      return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
    }
    return NextResponse.json({ interaction: updated });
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
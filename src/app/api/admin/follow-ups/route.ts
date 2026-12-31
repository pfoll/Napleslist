import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  RelationshipsCompareAndSetConflictError,
  updateRelationship,
} from "@/lib/relationships";
import {
  OpsStoreCompareAndSetConflictError,
  snoozeExceptionFollowUp,
  updateInteractionFollowUp,
} from "@/lib/store";
import { todayIso } from "@/lib/studio-dates";
import { snoozeFollowUpDate } from "@/lib/studio-today";

const schema = z
  .object({
    interactionId: z.string().min(1).optional(),
    relationshipId: z.string().min(1).optional(),
    exceptionId: z.string().min(1).optional(),
    submissionId: z.string().min(1),
    action: z.enum(["snooze", "complete"]),
    snooze: z.enum(["1d", "3d", "1w", "custom"]).optional(),
    customDate: z.string().optional(),
  })
  .refine(
    (value) =>
      Boolean(value.interactionId || value.relationshipId || value.exceptionId),
    { message: "Need a follow-up target" },
  );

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
    const complete = parsed.data.action === "complete";
    const snooze = parsed.data.snooze ?? "1d";
    const until = complete
      ? null
      : snoozeFollowUpDate(today, snooze, parsed.data.customDate);

    if (parsed.data.relationshipId) {
      const updated = await updateRelationship(parsed.data.relationshipId, {
        nextFollowUpDate: until ?? "",
      });
      if (!updated) {
        return NextResponse.json({ error: "Relationship not found" }, { status: 404 });
      }
      return NextResponse.json({ relationship: updated });
    }

    if (parsed.data.exceptionId && !parsed.data.interactionId) {
      const updated = await snoozeExceptionFollowUp({
        exceptionId: parsed.data.exceptionId,
        snoozedUntil: until,
        complete,
      });
      if (!updated) {
        return NextResponse.json({ error: "Exception not found" }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    const interactionId = parsed.data.interactionId;
    if (!interactionId) {
      return NextResponse.json({ error: "Invalid follow-up action" }, { status: 400 });
    }

    if (complete) {
      const updated = await updateInteractionFollowUp({
        interactionId,
        submissionId: parsed.data.submissionId,
        followUpCompletedAt: new Date().toISOString(),
        followUpSnoozedUntil: null,
      });
      if (!updated) {
        return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
      }
      return NextResponse.json({ interaction: updated });
    }

    const updated = await updateInteractionFollowUp({
      interactionId,
      submissionId: parsed.data.submissionId,
      followUpSnoozedUntil: until,
      nextStepDate: until,
    });
    if (!updated) {
      return NextResponse.json({ error: "Interaction not found" }, { status: 404 });
    }
    return NextResponse.json({ interaction: updated });
  } catch (error) {
    if (
      error instanceof OpsStoreCompareAndSetConflictError ||
      error instanceof RelationshipsCompareAndSetConflictError
    ) {
      return NextResponse.json({ error: "Conflict" }, { status: 409 });
    }
    if (isStorageUnavailableError(error)) {
      return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
    }
    throw error;
  }
}

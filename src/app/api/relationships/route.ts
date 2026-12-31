import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  RELATIONSHIP_ROLES,
  RELATIONSHIP_WARMTH,
  addRelationship,
  getRelationship,
  isIsoDate,
  listRelationships,
  logRelationshipTouch,
  oneLineNote,
  RelationshipsCompareAndSetConflictError,
  todayIsoDate,
  updateRelationship,
} from "@/lib/relationships";
import { sendRelationshipsWebhook } from "@/lib/relationships-webhook";

const isoDate = z
  .string()
  .trim()
  .refine((value) => value === "" || isIsoDate(value), "Use YYYY-MM-DD");

const contactFields = {
  name: z.string().trim().min(1),
  org: z.string().trim().min(1),
  role: z.enum(RELATIONSHIP_ROLES),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  warmth: z.enum(RELATIONSHIP_WARMTH),
  lastTouchDate: isoDate.optional(),
  lastNote: z.string().optional(),
  nextFollowUpDate: isoDate.optional(),
};

const createSchema = z.object(contactFields);

const patchSchema = z.object({
  id: z.string().trim().min(1),
  action: z.enum(["log_touch", "followup_requested", "update"]).optional(),
  name: z.string().trim().min(1).optional(),
  org: z.string().trim().min(1).optional(),
  role: z.enum(RELATIONSHIP_ROLES).optional(),
  phone: z.string().trim().optional(),
  email: z.string().trim().optional(),
  warmth: z.enum(RELATIONSHIP_WARMTH).optional(),
  lastTouchDate: isoDate.optional(),
  lastNote: z.string().optional(),
  nextFollowUpDate: isoDate.nullable().optional(),
});

const followUpSchema = z.object({
  action: z.literal("followup_requested"),
  id: z.string().trim().min(1),
});

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

async function emit(
  eventType: "contact_added" | "touch_logged" | "followup_requested",
  contact: Parameters<typeof sendRelationshipsWebhook>[1],
) {
  try {
    return await sendRelationshipsWebhook(eventType, contact);
  } catch {
    return { ok: false, status: null, reason: "Webhook request failed" };
  }
}

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () =>
    NextResponse.json({ contacts: await listRelationships(todayIsoDate()) }),
  );
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const followUp = followUpSchema.safeParse(body);
    if (followUp.success) {
      const contact = await getRelationship(followUp.data.id);
      if (!contact) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      const webhook = await emit("followup_requested", contact);
      return NextResponse.json({ ok: true, contact, webhook });
    }

    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid contact", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    try {
      const contact = await addRelationship({
        ...parsed.data,
        lastNote: oneLineNote(parsed.data.lastNote ?? ""),
        lastTouchDate: parsed.data.lastTouchDate || undefined,
        nextFollowUpDate: parsed.data.nextFollowUpDate || undefined,
      });
      const webhook = await emit("contact_added", contact);
      return NextResponse.json({ contact, webhook });
    } catch (error) {
      if (error instanceof RelationshipsCompareAndSetConflictError) {
        return NextResponse.json({ error: "Conflict" }, { status: 409 });
      }
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Could not save contact" },
        { status: 400 },
      );
    }
  });
}

export async function PATCH(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid patch" }, { status: 400 });
    }

    const action = parsed.data.action ?? "update";
    if (action === "followup_requested") {
      const contact = await getRelationship(parsed.data.id);
      if (!contact) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      const webhook = await emit("followup_requested", contact);
      return NextResponse.json({ ok: true, contact, webhook });
    }

    try {
      if (action === "log_touch") {
        const contact = await logRelationshipTouch({
          id: parsed.data.id,
          lastNote: parsed.data.lastNote ?? "",
          nextFollowUpDate:
            parsed.data.nextFollowUpDate === undefined
              ? undefined
              : parsed.data.nextFollowUpDate,
          today: parsed.data.lastTouchDate || todayIsoDate(),
        });
        if (!contact) {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        const webhook = await emit("touch_logged", contact);
        return NextResponse.json({ contact, webhook });
      }

      const contact = await updateRelationship(parsed.data.id, {
        name: parsed.data.name,
        org: parsed.data.org,
        role: parsed.data.role,
        phone: parsed.data.phone,
        email: parsed.data.email,
        warmth: parsed.data.warmth,
        lastTouchDate: parsed.data.lastTouchDate,
        lastNote:
          parsed.data.lastNote !== undefined
            ? oneLineNote(parsed.data.lastNote)
            : undefined,
        nextFollowUpDate:
          parsed.data.nextFollowUpDate === null
            ? ""
            : parsed.data.nextFollowUpDate,
      });
      if (!contact) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json({ contact });
    } catch (error) {
      if (error instanceof RelationshipsCompareAndSetConflictError) {
        return NextResponse.json({ error: "Conflict" }, { status: 409 });
      }
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json(
        {
          error:
            error instanceof Error ? error.message : "Could not update contact",
        },
        { status: 400 },
      );
    }
  });
}

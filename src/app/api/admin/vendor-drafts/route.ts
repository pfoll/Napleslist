import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  OpsStoreCompareAndSetConflictError,
  getVendorById,
  saveVendorOutreachDraft,
} from "@/lib/store";

const schema = z.object({
  vendorId: z.string().min(1),
  channel: z.enum(["email", "sms", "call"]),
  to: z.string(),
  subject: z.string(),
  body: z.string(),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid draft" }, { status: 400 });
  }
  const vendor = await getVendorById(parsed.data.vendorId);
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }
  try {
    const draft = await saveVendorOutreachDraft(parsed.data.vendorId, {
      channel: parsed.data.channel,
      to: parsed.data.to,
      subject: parsed.data.subject,
      body: parsed.data.body,
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ draft });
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

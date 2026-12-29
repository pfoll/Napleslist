import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import { getRelationship } from "@/lib/relationships";
import { getVendorById } from "@/lib/store";
import { cleanOutreachCopy, isPhoneLike } from "@/lib/outreach-channel";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";

const HEY_ACCOUNT = "920196";

const schema = z.object({
  contactId: z.string().trim().min(1).optional(),
  vendorId: z.string().trim().min(1).optional(),
  to: z.string().optional(),
  subject: z.string().trim().min(1),
  body: z.string().trim().min(1),
  source: z.literal("vendor-outreach").optional(),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid HEY draft" }, { status: 400 });
  }

  const contact = parsed.data.contactId
    ? await getRelationship(parsed.data.contactId)
    : undefined;
  const vendor = parsed.data.vendorId
    ? await getVendorById(parsed.data.vendorId)
    : undefined;
  const to = (parsed.data.to ?? contact?.email ?? vendor?.email ?? "").trim();

  if (isPhoneLike(to)) {
    return NextResponse.json({ error: "Email drafts need a valid email address" }, { status: 400 });
  }
  if (parsed.data.source === "vendor-outreach") {
    parsed.data.subject = cleanOutreachCopy(parsed.data.subject);
    parsed.data.body = cleanOutreachCopy(parsed.data.body);
  }

  const webhook = await sendGrokWebhook({
    eventType: "save_hey_draft",
    exceptionId: null,
    vendorId: vendor?.id ?? contact?.id ?? null,
    vendorName: vendor?.displayName ?? contact?.name ?? null,
    category: vendor?.category ?? contact?.org ?? null,
    reasonCode: null,
    actionTaken: "save_hey_draft",
    note: parsed.data.subject,
    recommendedAction: "Run hey compose --draft. Do not send.",
    ruleText: null,
    to,
    from: STUDIO_FOUNDER_FROM,
    subject: parsed.data.subject,
    body: parsed.data.body,
    timestamp: new Date().toISOString(),
    name: vendor?.displayName ?? contact?.name ?? null,
    email: to || null,
    phone: vendor?.phone ?? contact?.phone ?? null,
    source: parsed.data.source ?? (vendor ? "vendor-roi" : "relationships"),
    account: HEY_ACCOUNT,
  });

  return NextResponse.json({
    ok: webhook.ok,
    draftOnly: true,
    from: STUDIO_FOUNDER_FROM,
    account: HEY_ACCOUNT,
    to,
    heyDraftUrl: webhook.heyDraftUrl ?? null,
    webhook,
  });
}

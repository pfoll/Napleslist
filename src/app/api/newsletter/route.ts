import { NextResponse } from "next/server";
import { z } from "zod";
import { submitNewsletterSignup } from "@/lib/leads";
import { listSubscribers, removeSubscribers } from "@/lib/store";
import { requestHasAdminKey } from "@/lib/admin-auth";

const schema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
  source: z.string().optional(),
});

const deleteSchema = z.object({
  emails: z.array(z.string()).optional(),
  domains: z.array(z.string()).optional(),
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const subscribers = await listSubscribers();
  return NextResponse.json({
    subscribers,
    totalSubscribers: subscribers.length,
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }
  const result = await submitNewsletterSignup({
    email: parsed.data.email,
    name: parsed.data.name,
    source: parsed.data.source ?? "website",
  });
  return NextResponse.json({
    ok: true,
    subscriber: result.subscriber,
    created: result.created,
    totalSubscribers: result.totalSubscribers,
    webhook: result.webhook
      ? {
          ok: result.webhook.ok,
          status: result.webhook.status,
          reason: result.webhook.reason,
        }
      : null,
  });
}

export async function DELETE(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = deleteSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide emails and/or domains to remove" },
      { status: 400 },
    );
  }
  const emails = (parsed.data.emails ?? []).map((value) => value.trim()).filter(Boolean);
  const domains = (parsed.data.domains ?? []).map((value) => value.trim()).filter(Boolean);
  if (!emails.length && !domains.length) {
    return NextResponse.json(
      { error: "Provide emails and/or domains to remove" },
      { status: 400 },
    );
  }
  const result = await removeSubscribers({ emails, domains });
  return NextResponse.json({
    ok: true,
    removedCount: result.removedCount,
    remainingCount: result.remainingCount,
    removedEmails: result.removedEmails,
  });
}

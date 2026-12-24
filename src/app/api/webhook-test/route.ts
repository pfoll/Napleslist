import { NextResponse } from "next/server";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const timestamp = new Date().toISOString();
  const result = await sendGrokWebhook({ eventType: "ping", timestamp });
  return NextResponse.json({
    ok: result.ok,
    status: result.status,
    label: result.ok ? `Connected · HTTP ${result.status}` : result.reason,
    timestamp,
  });
}

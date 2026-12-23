import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { listDecisions, recordDecision } from "@/lib/store";

const schema = z.object({
  exceptionId: z.string().min(1),
  patrickDecision: z.enum(["approve", "modify", "defer", "reject"]),
  reason: z.string().min(1),
  promotedToRule: z.boolean().default(false),
  ruleText: z.string().optional(),
});

export async function GET() {
  return NextResponse.json({ decisions: listDecisions() });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  }
  try {
    const result = recordDecision(parsed.data);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Exception not found" }, { status: 404 });
  }
}

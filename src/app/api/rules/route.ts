import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { addRule, getWeights, listRules } from "@/lib/store";

const schema = z.object({
  exceptionType: z.enum([
    "data-license",
    "founding-pitch",
    "reputation",
    "editorial",
    "renewal",
  ]),
  rule: z.string().min(1),
  sourceDecisionId: z.string().optional(),
});

export async function GET() {
  return NextResponse.json({ rules: listRules(), weights: getWeights() });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid rule" }, { status: 400 });
  }
  const rule = addRule({
    id: `rule-${Date.now()}`,
    exceptionType: parsed.data.exceptionType,
    rule: parsed.data.rule,
    createdAt: new Date().toISOString(),
    sourceDecisionId: parsed.data.sourceDecisionId ?? "manual",
    consistentDecisions: 0,
  });
  return NextResponse.json({ rule });
}

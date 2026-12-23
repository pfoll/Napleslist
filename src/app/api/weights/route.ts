import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { getWeights, saveWeights } from "@/lib/store";
import { DEFAULT_WEIGHTS } from "@/lib/triage-scoring";

const schema = z.object({
  revenue: z.number(),
  trust: z.number(),
  sla: z.number(),
  conversion: z.number(),
  scarcity: z.number(),
  effort: z.number(),
});

export async function GET() {
  return NextResponse.json({
    weights: getWeights(),
    defaults: DEFAULT_WEIGHTS,
  });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid weights" }, { status: 400 });
  }
  return NextResponse.json({ weights: saveWeights(parsed.data) });
}

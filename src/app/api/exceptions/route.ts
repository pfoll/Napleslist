import { NextResponse } from "next/server";
import { getWeights, listExceptions } from "@/lib/store";
import { rankExceptions } from "@/lib/triage-scoring";

export async function GET() {
  const weights = await getWeights();
  const ranked = rankExceptions(await listExceptions(), weights);
  return NextResponse.json({
    exceptions: ranked.map(({ exception, priority }) => ({
      ...exception,
      priority,
    })),
    weights,
  });
}

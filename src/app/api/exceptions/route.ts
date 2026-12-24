import { NextResponse } from "next/server";
import { getWeights, listExceptions } from "@/lib/store";
import { rankExceptions } from "@/lib/triage-scoring";

export async function GET() {
  const weights = getWeights();
  const ranked = rankExceptions(listExceptions(), weights);
  return NextResponse.json({
    exceptions: ranked.map(({ exception, priority }) => ({
      ...exception,
      priority,
    })),
    weights,
  });
}

import { NextResponse } from "next/server";
import { REVENUE_GOAL } from "@/config/pricing";
import { revenueSummary } from "@/lib/store";

export async function GET() {
  const summary = revenueSummary();
  return NextResponse.json({
    ok: true,
    app: "napleslist",
    ...summary,
    goalMonthly: REVENUE_GOAL.monthly,
    goalBiweekly: REVENUE_GOAL.biweekly,
  });
}

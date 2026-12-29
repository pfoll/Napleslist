import { NextResponse } from "next/server";

/**
 * Public vendor counters used to write Upstash. Referral proof now lives in
 * PostHog only. This route stays so old beacons do not 404, and it makes no
 * storage or rate-limit writes.
 */
export async function POST(request: Request) {
  void request;
  return new NextResponse(null, { status: 204 });
}

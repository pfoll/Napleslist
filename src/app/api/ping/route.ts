import { NextResponse } from "next/server";

/** Public liveness probe. Zero storage / Upstash / Blob calls. */
export async function GET() {
  return NextResponse.json({ ok: true });
}

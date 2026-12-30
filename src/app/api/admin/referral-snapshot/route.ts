import { NextResponse } from "next/server";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  readLatestReferralSnapshot,
  saveReferralSnapshot,
} from "@/lib/referral-store";
import {
  REFERRAL_SNAPSHOT_MAX_BYTES,
  validateReferralSnapshot,
} from "@/lib/referral-snapshot";
import { listVendors } from "@/lib/store";

export const runtime = "nodejs";

function snapshotSecret(): string {
  return String(process.env.REFERRAL_SNAPSHOT_SECRET ?? "").trim();
}

function bearerMatches(request: Request, secret: string): boolean {
  const authorization = request.headers.get("authorization") ?? "";
  const bearer = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  if (!secret || !bearer || bearer.length !== secret.length) return false;
  let mismatch = 0;
  for (let i = 0; i < secret.length; i += 1) {
    mismatch |= bearer.charCodeAt(i) ^ secret.charCodeAt(i);
  }
  return mismatch === 0;
}

export async function POST(request: Request) {
  const secret = snapshotSecret();
  if (!secret) {
    return NextResponse.json({ error: "REFERRAL_SNAPSHOT_SECRET is not configured" }, { status: 503 });
  }
  if (!bearerMatches(request, secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > REFERRAL_SNAPSHOT_MAX_BYTES) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ errors: ["Invalid JSON"] }, { status: 400 });
  }

  let known = new Set<string>();
  try {
    known = new Set((await listVendors()).map((vendor) => vendor.id));
  } catch {
    known = new Set();
  }

  const validated = validateReferralSnapshot(body, known);
  if (!validated.ok || !validated.snapshot || !validated.etDate) {
    return NextResponse.json({ errors: validated.errors }, { status: 400 });
  }

  const url = new URL(request.url);
  const stored = `referrals:v1:${validated.etDate}`;
  if (url.searchParams.get("dryRun") === "1") {
    return NextResponse.json({ ok: true, stored, warnings: validated.warnings, dryRun: true });
  }

  try {
    await saveReferralSnapshot(validated.etDate, validated.snapshot);
  } catch {
    return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
  }

  return NextResponse.json({ ok: true, stored, warnings: validated.warnings });
}

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const url = new URL(request.url);
  if (url.searchParams.get("latest") !== "1") {
    return NextResponse.json({ error: "latest=1 is required" }, { status: 400 });
  }
  try {
    const latest = await readLatestReferralSnapshot();
    if (!latest) return NextResponse.json({ ok: true, latest: null });
    return NextResponse.json({ ok: true, latest });
  } catch {
    return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
  }
}

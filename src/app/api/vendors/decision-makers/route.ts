import { NextResponse } from "next/server";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  listVendorDecisionMakers,
  parseVendorDecisionMakersPayload,
  saveVendorDecisionMakers,
} from "@/lib/vendor-decision-makers";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return NextResponse.json({ records: await listVendorDecisionMakers() });
}

async function upsert(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  const body = await request.json().catch(() => null);
  const parsed = parseVendorDecisionMakersPayload(body);
  if (
    parsed.records.length === 0 &&
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    !("records" in body) &&
    !("vendors" in body)
  ) {
    return NextResponse.json(
      { error: "Expected { records: [...] } or { vendors: [...] }" },
      { status: 400 },
    );
  }
  try {
    const replace =
      body &&
      typeof body === "object" &&
      !Array.isArray(body) &&
      (body as { replace?: unknown }).replace === true;
    const state = await saveVendorDecisionMakers(body, { replace });
    return NextResponse.json({ records: state.records, updatedAt: state.updatedAt });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save decision makers",
      },
      { status: 400 },
    );
  }
}

export async function POST(request: Request) {
  return upsert(request);
}

export async function PUT(request: Request) {
  return upsert(request);
}

import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { listVendors } from "@/lib/store";
import {
  importVendorDecisionMakers,
  listVendorDecisionMakers,
  planVendorDecisionMakerImport,
} from "@/lib/vendor-decision-makers";

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () =>
    NextResponse.json({ records: await listVendorDecisionMakers() }),
  );
}

async function upsert(request: Request) {
  if (!requestHasAdminKey(request)) return unauthorized();
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const vendors = await listVendors();
    const preview = planVendorDecisionMakerImport(body, vendors);

    if (!preview.recognized) {
      return NextResponse.json(
        {
          error: preview.reason ?? "Unrecognized decision-maker JSON shape.",
          matched: 0,
          unmatched: 0,
          written: 0,
          unmatchedNames: [],
          records: [],
        },
        { status: 422 },
      );
    }

    if (preview.written === 0) {
      return NextResponse.json(
        {
          error: preview.reason ?? "No decision-maker rows were written.",
          matched: preview.matched,
          unmatched: preview.unmatched,
          written: 0,
          unmatchedNames: preview.unmatchedNames,
          records: [],
        },
        { status: 422 },
      );
    }

    try {
      const replace =
        body &&
        typeof body === "object" &&
        !Array.isArray(body) &&
        (body as { replace?: unknown }).replace === true;
      const result = await importVendorDecisionMakers(body, vendors, { replace });
      return NextResponse.json({
        records: result.records,
        updatedAt: result.updatedAt,
        matched: result.matched,
        unmatched: result.unmatched,
        written: result.written,
        unmatchedNames: result.unmatchedNames,
      });
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not save decision makers",
          matched: 0,
          unmatched: 0,
          written: 0,
          unmatchedNames: [],
        },
        { status: 400 },
      );
    }
  });
}

export async function POST(request: Request) {
  return upsert(request);
}

export async function PUT(request: Request) {
  return upsert(request);
}

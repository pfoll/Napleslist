import { NextResponse } from "next/server";
import { z } from "zod";
import { guardPublicPost } from "@/lib/public-post-guard";
import { incrementVendorEvent } from "@/lib/store";
import { runStorageAware } from "@/lib/storage-http";
import { VENDOR_EVENT_TYPES } from "@/lib/types";

const schema = z
  .object({
    vendorId: z.string().min(1).optional(),
    vendorSlug: z.string().min(1).optional(),
    eventType: z.enum(VENDOR_EVENT_TYPES),
  })
  .refine((value) => Boolean(value.vendorId || value.vendorSlug), {
    message: "vendorId or vendorSlug is required",
  });

async function parseBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return request.json().catch(() => null);
  }
  const text = await request.text().catch(() => "");
  if (!text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const guard = await guardPublicPost(request, {
    bucket: "vendor-events",
    parseBody,
  });
  if (!guard.allowed) return guard.response;
  const parsed = schema.safeParse(guard.body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vendor event" }, { status: 400 });
  }
  return runStorageAware(async () => {
    const counters = await incrementVendorEvent(parsed.data);
    if (!counters) {
      return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  });
}

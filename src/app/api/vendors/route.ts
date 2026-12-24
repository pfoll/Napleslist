import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { listVendors, updateVendor, upsertVendor } from "@/lib/store";
import { TRADE_CATEGORIES, type Vendor } from "@/lib/types";

const vendorSchema = z.object({
  id: z.string().optional(),
  slug: z.string().min(1),
  name: z.string().min(1),
  displayName: z.string().min(1),
  category: z.enum(TRADE_CATEGORIES),
  services: z.array(z.string()).default([]),
  website: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  phoneHref: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  serviceArea: z.string().nullable().optional(),
  hours: z.string().nullable().optional(),
  founded: z.string().nullable().optional(),
  license: z.string().nullable().optional(),
  blurb: z.string().min(1),
  listingTier: z.enum(["basic", "preferred", "anchor"]).optional(),
  preferred: z.boolean().optional(),
  claimed: z.boolean().optional(),
  pipelineStage: z
    .enum([
      "spotted",
      "researched",
      "outreach-sent",
      "founding-pitch",
      "active-preferred",
      "renewal-due",
    ])
    .optional(),
  mrr: z.number().optional(),
  verifiedLicense: z.boolean().optional(),
  billingStatus: z.enum(["active", "past_due", "canceled"]).optional(),
  stripeCustomerId: z.string().nullable().optional(),
  stripeSubscriptionId: z.string().nullable().optional(),
});

export async function GET() {
  return NextResponse.json({ vendors: await listVendors() });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = vendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vendor", details: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;
  const vendor: Vendor = {
    id: data.id ?? `v-${Date.now()}`,
    slug: data.slug,
    name: data.name,
    displayName: data.displayName,
    category: data.category,
    services: data.services,
    website: data.website ?? null,
    phone: data.phone ?? null,
    phoneHref: data.phoneHref ?? null,
    email: data.email ?? null,
    address: data.address ?? null,
    serviceArea: data.serviceArea ?? null,
    hours: data.hours ?? null,
    founded: data.founded ?? null,
    license: data.license ?? null,
    blurb: data.blurb,
    listingTier: data.listingTier ?? "basic",
    preferred: data.preferred ?? data.listingTier === "preferred",
    claimed: data.claimed ?? false,
    pipelineStage: data.pipelineStage ?? "spotted",
    mrr: data.mrr ?? 0,
    verifiedLicense: data.verifiedLicense ?? false,
  };
  return NextResponse.json({ vendor: await upsertVendor(vendor) });
}

export async function PATCH(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ id: z.string(), patch: vendorSchema.partial() })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid patch" }, { status: 400 });
  }
  const vendor = await updateVendor(parsed.data.id, parsed.data.patch as Partial<Vendor>);
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ vendor });
}

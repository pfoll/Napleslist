import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { deleteVendor, ensureFoundingPitchQueue, getVendorBySlug, listPublicVendors, listVendorEvents, listVendors, updateVendor, upsertVendor } from "@/lib/store";
import { normalizeVendorCategory } from "@/lib/store";
import type { Vendor } from "@/lib/types";

const vendorSchema = z.object({
  id: z.string().optional(),
  slug: z.string().min(1),
  name: z.string().min(1),
  displayName: z.string().min(1),
  category: z.string().trim().min(1),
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
  studioLicenseChecked: z.boolean().optional(),
  decisionMakerName: z.string().trim().max(160).nullable().optional(),
  decisionMakerTitle: z.string().trim().max(160).nullable().optional(),
  decisionMakerEmail: z.string().trim().max(160).nullable().optional(),
  decisionMakerPhone: z.string().trim().max(160).nullable().optional(),
  demandCategory: z.string().nullable().optional(),
  billingStatus: z.enum(["active", "past_due", "canceled"]).optional(),
  stripeCustomerId: z.string().nullable().optional(),
  stripeSubscriptionId: z.string().nullable().optional(),
});

function requestIsAdminGet(request: Request): boolean {
  const key = process.env.ADMIN_ACCESS_KEY;
  if (!key) return false;
  return requestHasAdminKey(request);
}

export async function GET(request: Request) {
  if (requestIsAdminGet(request)) {
    const [vendors, events] = await Promise.all([listVendors(), listVendorEvents()]);
    return NextResponse.json({
      vendors: vendors.map((vendor) => ({
        ...vendor,
        roi: events.find((item) => item.vendorId === vendor.id) ?? null,
      })),
    });
  }
  return NextResponse.json({ vendors: await listPublicVendors() });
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
  const existing = await getVendorBySlug(data.slug);
  const vendor: Vendor = {
    id: existing?.id ?? data.id ?? `v-${Date.now()}`,
    slug: data.slug,
    name: data.name,
    displayName: data.displayName,
    category: normalizeVendorCategory(data.category),
    services: data.services,
    website: data.website ?? existing?.website ?? null,
    phone: data.phone ?? existing?.phone ?? null,
    phoneHref: data.phoneHref ?? existing?.phoneHref ?? null,
    email: data.email ?? existing?.email ?? null,
    address: data.address ?? existing?.address ?? null,
    serviceArea: data.serviceArea ?? existing?.serviceArea ?? null,
    hours: data.hours ?? existing?.hours ?? null,
    founded: data.founded ?? existing?.founded ?? null,
    license: data.license ?? existing?.license ?? null,
    blurb: data.blurb,
    listingTier: data.listingTier ?? existing?.listingTier ?? "basic",
    preferred: data.preferred ?? existing?.preferred ?? data.listingTier === "preferred",
    claimed: data.claimed ?? existing?.claimed ?? false,
    pipelineStage: data.pipelineStage ?? existing?.pipelineStage ?? "spotted",
    mrr: data.mrr ?? existing?.mrr ?? 0,
    verifiedLicense: data.verifiedLicense ?? existing?.verifiedLicense ?? false,
    studioLicenseChecked:
      data.studioLicenseChecked ?? existing?.studioLicenseChecked ?? false,
    ...((data.decisionMakerName ?? existing?.decisionMakerName) ? { decisionMakerName: data.decisionMakerName ?? existing?.decisionMakerName } : {}),
    ...((data.decisionMakerTitle ?? existing?.decisionMakerTitle) ? { decisionMakerTitle: data.decisionMakerTitle ?? existing?.decisionMakerTitle } : {}),
    ...((data.decisionMakerEmail ?? existing?.decisionMakerEmail) ? { decisionMakerEmail: data.decisionMakerEmail ?? existing?.decisionMakerEmail } : {}),
    ...((data.decisionMakerPhone ?? existing?.decisionMakerPhone) ? { decisionMakerPhone: data.decisionMakerPhone ?? existing?.decisionMakerPhone } : {}),
    demandCategory: data.demandCategory ?? existing?.demandCategory ?? null,
  };
  try {
    const saved = await upsertVendor(vendor);
    await ensureFoundingPitchQueue();
    return NextResponse.json({ vendor: saved });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not save vendor" },
      { status: 400 },
    );
  }
}

export async function DELETE(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = new URL(request.url).searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing vendor id" }, { status: 400 });
  }
  const vendor = await deleteVendor(id);
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true, vendor });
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
  const source =
    body && typeof body === "object" && body !== null && "patch" in body
      ? (body as { patch?: unknown }).patch
      : null;
  const submitted =
    source && typeof source === "object" && source !== null
      ? (source as Record<string, unknown>)
      : {};
  const patch = Object.fromEntries(
    Object.entries(parsed.data.patch).filter(([key]) =>
      Object.prototype.hasOwnProperty.call(submitted, key),
    ),
  ) as Partial<Vendor>;
  const vendor = await updateVendor(parsed.data.id, patch);
  if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await ensureFoundingPitchQueue();
  return NextResponse.json({ vendor });
}

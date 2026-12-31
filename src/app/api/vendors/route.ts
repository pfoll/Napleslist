import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import {
  emailRecipientAddress,
  isPhoneLike,
} from "@/lib/outreach-channel";
import { deleteVendor, ensureFoundingPitchQueue, getVendorById, getVendorBySlug, listVendorEvents, listVendors, updateVendor, upsertVendor } from "@/lib/store";
import { normalizeVendorCategory } from "@/lib/store";
import { todayIso } from "@/lib/studio-dates";
import type { Vendor } from "@/lib/types";
import { sealIssueBlockReason } from "@/lib/vendor-vetting";

const DECISION_MAKER_MAX = 160;
const decisionMakerField = z
  .string()
  .trim()
  .max(DECISION_MAKER_MAX)
  .nullable()
  .optional();

function decisionMakerContactError(fields: {
  decisionMakerEmail?: string | null;
  decisionMakerPhone?: string | null;
}): string | null {
  const email = fields.decisionMakerEmail?.trim() ?? "";
  if (email && !emailRecipientAddress(email)) {
    return "Decision maker email needs a valid email address";
  }
  const phone = fields.decisionMakerPhone?.trim() ?? "";
  if (phone && !isPhoneLike(phone)) {
    return "Decision maker phone needs a phone number";
  }
  return null;
}

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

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
  decisionMakerName: decisionMakerField,
  decisionMakerTitle: decisionMakerField,
  decisionMakerEmail: decisionMakerField,
  decisionMakerPhone: decisionMakerField,
  licenseVerifiedAt: isoDate,
  licenseExpiresAt: isoDate,
  licenseCheckNotes: z.string().nullable().optional(),
  coiCarrier: z.string().nullable().optional(),
  coiExpiresAt: isoDate,
  coiVerifiedAt: isoDate,
  coiNotes: z.string().nullable().optional(),
  reviewScanDone: z.boolean().optional(),
  reviewScanAt: isoDate,
  reviewScanNotes: z.string().nullable().optional(),
  sealIssued: z.boolean().optional(),
  sealIssuedAt: isoDate,
  sealRevokedAt: isoDate,
  activatedAt: isoDate,
  demandCategory: z.string().nullable().optional(),
  billingStatus: z.enum(["active", "past_due", "canceled"]).optional(),
  stripeCustomerId: z.string().nullable().optional(),
  stripeSubscriptionId: z.string().nullable().optional(),
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const [vendors, events] = await Promise.all([listVendors(), listVendorEvents()]);
    return NextResponse.json({
      vendors: vendors.map((vendor) => ({
        ...vendor,
        roi: events.find((item) => item.vendorId === vendor.id) ?? null,
      })),
    });
  });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const parsed = vendorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid vendor", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const data = parsed.data;
    const contactError = decisionMakerContactError(data);
    if (contactError) {
      return NextResponse.json({ error: contactError }, { status: 400 });
    }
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
      preferred:
        data.preferred ?? existing?.preferred ?? data.listingTier === "preferred",
      claimed: data.claimed ?? existing?.claimed ?? false,
      pipelineStage: data.pipelineStage ?? existing?.pipelineStage ?? "spotted",
      mrr: data.mrr ?? existing?.mrr ?? 0,
      verifiedLicense: data.verifiedLicense ?? existing?.verifiedLicense ?? false,
      studioLicenseChecked:
        data.studioLicenseChecked ?? existing?.studioLicenseChecked ?? false,
      decisionMakerName:
        data.decisionMakerName ?? existing?.decisionMakerName ?? null,
      decisionMakerTitle:
        data.decisionMakerTitle ?? existing?.decisionMakerTitle ?? null,
      decisionMakerEmail:
        data.decisionMakerEmail ?? existing?.decisionMakerEmail ?? null,
      decisionMakerPhone:
        data.decisionMakerPhone ?? existing?.decisionMakerPhone ?? null,
      licenseVerifiedAt: data.licenseVerifiedAt ?? existing?.licenseVerifiedAt ?? null,
      licenseExpiresAt: data.licenseExpiresAt ?? existing?.licenseExpiresAt ?? null,
      licenseCheckNotes: data.licenseCheckNotes ?? existing?.licenseCheckNotes ?? null,
      coiCarrier: data.coiCarrier ?? existing?.coiCarrier ?? null,
      coiExpiresAt: data.coiExpiresAt ?? existing?.coiExpiresAt ?? null,
      coiVerifiedAt: data.coiVerifiedAt ?? existing?.coiVerifiedAt ?? null,
      coiNotes: data.coiNotes ?? existing?.coiNotes ?? null,
      reviewScanDone: data.reviewScanDone ?? existing?.reviewScanDone ?? false,
      reviewScanAt: data.reviewScanAt ?? existing?.reviewScanAt ?? null,
      reviewScanNotes: data.reviewScanNotes ?? existing?.reviewScanNotes ?? null,
      sealIssued: data.sealIssued ?? existing?.sealIssued ?? false,
      sealIssuedAt: data.sealIssuedAt ?? existing?.sealIssuedAt ?? null,
      sealRevokedAt: data.sealRevokedAt ?? existing?.sealRevokedAt ?? null,
      activatedAt: data.activatedAt ?? existing?.activatedAt ?? null,
      demandCategory: data.demandCategory ?? existing?.demandCategory ?? null,
    };
    if (vendor.sealIssued === true && existing?.sealIssued !== true) {
      const blocked = sealIssueBlockReason(vendor);
      if (blocked) {
        return NextResponse.json({ error: blocked }, { status: 400 });
      }
      vendor.sealIssuedAt = vendor.sealIssuedAt ?? todayIso();
      vendor.sealRevokedAt = null;
    }
    try {
      const saved = await upsertVendor(vendor);
      await ensureFoundingPitchQueue();
      return NextResponse.json({ vendor: saved });
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Could not save vendor" },
        { status: 400 },
      );
    }
  });
}

export async function DELETE(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const id = new URL(request.url).searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "Missing vendor id" }, { status: 400 });
    }
    const vendor = await deleteVendor(id);
    if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ ok: true, vendor });
  });
}

export async function PATCH(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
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
    const current = await getVendorById(parsed.data.id);
    if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const contactError = decisionMakerContactError(parsed.data.patch);
    if (contactError) {
      return NextResponse.json({ error: contactError }, { status: 400 });
    }
    if (patch.sealIssued === true && current.sealIssued !== true) {
      const blocked = sealIssueBlockReason({ ...current, ...patch });
      if (blocked) {
        return NextResponse.json({ error: blocked }, { status: 400 });
      }
      patch.sealIssuedAt = patch.sealIssuedAt ?? todayIso();
      patch.sealRevokedAt = null;
    }
    if (patch.sealIssued === false && current.sealIssued === true) {
      patch.sealRevokedAt = patch.sealRevokedAt ?? todayIso();
    }
    let vendor: Vendor | undefined;
    try {
      vendor = await updateVendor(parsed.data.id, patch);
    } catch (error) {
      const status =
        error && typeof error === "object" && "status" in error
          ? Number((error as { status: number }).status)
          : 400;
      return NextResponse.json(
        { error: error instanceof Error ? error.message : "Could not save vendor" },
        { status: status || 400 },
      );
    }
    if (!vendor) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await ensureFoundingPitchQueue();
    return NextResponse.json({ vendor });
  });
}

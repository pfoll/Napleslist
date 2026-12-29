import type { PipelineStage, Vendor } from "@/lib/types";

export const PIPELINE_STAGES: PipelineStage[] = [
  "spotted",
  "researched",
  "outreach-sent",
  "founding-pitch",
  "active-preferred",
  "renewal-due",
];

export type VendorFilterQuery = {
  stage?: PipelineStage | null;
  paid?: boolean | null;
  category?: string | null;
  vendor?: string | null;
};

export function isPipelineStage(value: string): value is PipelineStage {
  return (PIPELINE_STAGES as string[]).includes(value);
}

export function parseVendorStageParam(
  value: string | string[] | null | undefined,
): PipelineStage | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const slug = raw.trim().toLowerCase();
  return isPipelineStage(slug) ? slug : null;
}

export function parsePaidParam(
  value: string | string[] | null | undefined,
): boolean {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return false;
  const slug = raw.trim().toLowerCase();
  return slug === "true" || slug === "1" || slug === "paid";
}

export function parseSingleParam(
  value: string | string[] | null | undefined,
): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

export function isPaidVendor(vendor: Vendor): boolean {
  if (vendor.mrr > 0) return true;
  if (vendor.billingStatus === "active") return true;
  return Boolean(vendor.stripeSubscriptionId);
}

export function filterVendorsByStage(
  vendors: Vendor[],
  stage: PipelineStage | null,
): Vendor[] {
  if (!stage) return vendors;
  return vendors.filter((vendor) => vendor.pipelineStage === stage);
}

export function filterVendorsByQuery(
  vendors: Vendor[],
  query: VendorFilterQuery,
): Vendor[] {
  let next = vendors;
  if (query.stage) next = filterVendorsByStage(next, query.stage);
  if (query.paid) next = next.filter(isPaidVendor);
  if (query.category) {
    const category = query.category.toLowerCase();
    next = next.filter((vendor) => vendor.category.toLowerCase() === category);
  }
  if (query.vendor) {
    const vendorId = query.vendor.toLowerCase();
    next = next.filter(
      (vendor) =>
        vendor.id.toLowerCase() === vendorId ||
        vendor.slug.toLowerCase() === vendorId,
    );
  }
  return next;
}

export function vendorStageHref(stage: PipelineStage | null): string {
  return stage ? `/admin/vendors?stage=${stage}` : "/admin/vendors";
}

export function vendorPaidHref(): string {
  return "/admin/vendors?paid=true";
}

export function buildVendorFilterHref(query: VendorFilterQuery): string {
  const params = new URLSearchParams();
  if (query.stage) params.set("stage", query.stage);
  if (query.paid) params.set("paid", "true");
  if (query.category) params.set("category", query.category);
  if (query.vendor) params.set("vendor", query.vendor);
  const encoded = params.toString();
  return encoded ? `/admin/vendors?${encoded}` : "/admin/vendors";
}

/** Active Paid Pros and MRR tiles always drill to the paid filter, never founding-pitch. */
export function mrrRunRateVendorHref(paidVendors?: number): string {
  void paidVendors;
  return vendorPaidHref();
}

export function activePaidProsHref(): string {
  return vendorPaidHref();
}

const STAGE_LABELS: Record<PipelineStage, string> = {
  spotted: "Spotted",
  researched: "Researched",
  "outreach-sent": "Outreach Sent",
  "founding-pitch": "Founding Pitch",
  "active-preferred": "Active Paid",
  "renewal-due": "Renewal Due",
};

/** Human-readable pipeline stage label. Never returns kebab-case or ALL-CAPS slugs. */
export function vendorStageLabel(stage: PipelineStage): string {
  return STAGE_LABELS[stage] ?? stage;
}

/**
 * Replace raw pipeline stage slugs in operator-facing copy with readable labels.
 * Hyphenated slugs match case-insensitively. Single-word slugs only match lowercase
 * so Title Case labels like "Spotted" are not treated as raw slugs.
 */
export function humanizeStageSlugsInCopy(value: string | null | undefined): string {
  let next = String(value ?? "");
  if (!next) return next;
  for (const stage of PIPELINE_STAGES) {
    const escaped = stage.replace(/-/g, "\\-");
    if (stage.includes("-")) {
      next = next.replace(
        new RegExp(`\\b${escaped}\\b`, "gi"),
        vendorStageLabel(stage),
      );
    } else {
      next = next.replace(new RegExp(`\\b${escaped}\\b`, "g"), vendorStageLabel(stage));
    }
  }
  return next;
}

/** True when operator-facing copy still contains a raw pipeline stage slug. */
export function containsRawStageSlug(value: string | null | undefined): boolean {
  const source = String(value ?? "");
  if (!source) return false;
  for (const stage of PIPELINE_STAGES) {
    const escaped = stage.replace(/-/g, "\\-");
    if (stage.includes("-")) {
      if (new RegExp(`\\b${escaped}\\b`, "i").test(source)) return true;
    } else if (new RegExp(`\\b${escaped}\\b`).test(source)) {
      return true;
    }
  }
  return false;
}

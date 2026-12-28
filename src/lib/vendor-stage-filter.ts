import type { PipelineStage, Vendor } from "@/lib/types";

export const PIPELINE_STAGES: PipelineStage[] = [
  "spotted",
  "researched",
  "outreach-sent",
  "founding-pitch",
  "active-preferred",
  "renewal-due",
];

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

export function filterVendorsByStage(
  vendors: Vendor[],
  stage: PipelineStage | null,
): Vendor[] {
  if (!stage) return vendors;
  return vendors.filter((vendor) => vendor.pipelineStage === stage);
}

export function vendorStageHref(stage: PipelineStage | null): string {
  return stage ? `/admin/vendors?stage=${stage}` : "/admin/vendors";
}

export function mrrRunRateVendorHref(paidVendors: number): string {
  return paidVendors > 0
    ? vendorStageHref("active-preferred")
    : vendorStageHref("founding-pitch");
}

export function vendorStageLabel(stage: PipelineStage): string {
  return stage.replace(/-/g, " ").toUpperCase();
}

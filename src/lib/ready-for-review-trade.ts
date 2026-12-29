import type { ExceptionItem, Vendor } from "@/lib/types";

const STAGE_SLUGS = new Set([
  "spotted",
  "researched",
  "outreach-sent",
  "founding-pitch",
  "active-preferred",
  "renewal-due",
]);

const EXCEPTION_TYPE_SLUGS = new Set([
  "data-license",
  "founding-pitch",
  "reputation",
  "editorial",
  "renewal",
]);

function isRawSlug(value: string): boolean {
  const slug = value.trim().toLowerCase();
  return STAGE_SLUGS.has(slug) || EXCEPTION_TYPE_SLUGS.has(slug);
}

function vendorLookup(
  vendors: Vendor[] | Map<string, Pick<Vendor, "id" | "category">> | undefined,
  entityId: string,
): Pick<Vendor, "category"> | undefined {
  if (!vendors || !entityId) return undefined;
  if (vendors instanceof Map) return vendors.get(entityId);
  return vendors.find((vendor) => vendor.id === entityId);
}

/**
 * Resolves the human-readable Trade label for a Ready for Review row.
 * Never returns a raw exception type or pipeline stage slug like "founding-pitch".
 */
export function resolveReadyForReviewTrade(
  exception: Pick<ExceptionItem, "type" | "entityId" | "scoring" | "impact">,
  vendors?: Vendor[] | Map<string, Pick<Vendor, "id" | "category">>,
): string {
  const fromScoring = String(exception.scoring?.vendorCategory ?? "").trim();
  if (fromScoring && !isRawSlug(fromScoring)) return fromScoring;

  const fromDemand = String(exception.scoring?.demandCategory ?? "").trim();
  if (fromDemand && !isRawSlug(fromDemand)) return fromDemand;

  const vendor = vendorLookup(vendors, exception.entityId);
  const fromVendor = String(vendor?.category ?? "").trim();
  if (fromVendor && !isRawSlug(fromVendor)) return fromVendor;

  const impact = String(exception.impact ?? "");
  const impactMatch = impact.match(/Founding outreach\s*[·.]\s*(.+)$/i);
  if (impactMatch?.[1]) {
    const fromImpact = impactMatch[1].trim();
    if (fromImpact && !isRawSlug(fromImpact)) return fromImpact;
  }

  return "Trade pending";
}

/**
 * Why now copy for founding pitches, including already-approved ones, always
 * names the vendor's current category.
 */
export function resolveFoundingWhyNow(
  exception: Pick<ExceptionItem, "type" | "why">,
  vendor?: Pick<Vendor, "category"> | null,
): string {
  const why = String(exception.why ?? "");
  const category = String(vendor?.category ?? "").trim();
  if (exception.type !== "founding-pitch" || !category) return why;
  const stale = why.match(/ is a basic (.+?) listing in the /)?.[1];
  if (!stale || stale === category) return why;
  return why.split(stale).join(category);
}

import { todayIso } from "@/lib/studio-dates";
import type { ExceptionItem, Vendor } from "@/lib/types";

export const DETAILING_OUTREACH_PARK_UNTIL = "2027-01-15";

export const PARKED_DETAILING_PITCH_NAMES = [
  "Garcia Mobile Detailing",
  "Maritime Shine Detailing",
  "Marquise Diamond Mobile Detail",
  "Simply The Best Mobile Detailing",
  "Vellari Luxe",
] as const;

export const PARKED_DETAILING_PITCH_SLUGS = [
  "garcia-mobile-detailing",
  "maritime-shine-detailing",
  "marquise-diamond-mobile-detail",
  "simply-the-best-mobile-detailing",
  "vellari-luxe",
] as const;

const PARKED_NAME_SET = new Set(
  PARKED_DETAILING_PITCH_NAMES.map((name) => normalizeName(name)),
);
const PARKED_SLUG_SET = new Set<string>(PARKED_DETAILING_PITCH_SLUGS);

function normalizeName(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function isParkedDetailingPitchName(value: string | null | undefined): boolean {
  return PARKED_NAME_SET.has(normalizeName(value));
}

export function isParkedDetailingVendor(
  vendor: Pick<Vendor, "slug" | "name" | "displayName"> | null | undefined,
): boolean {
  if (!vendor) return false;
  return (
    PARKED_SLUG_SET.has(vendor.slug) ||
    isParkedDetailingPitchName(vendor.displayName) ||
    isParkedDetailingPitchName(vendor.name)
  );
}

export function isParkedDetailingPitch(
  exception: Pick<ExceptionItem, "type" | "entityId" | "entityLabel" | "title">,
  vendors: Array<Pick<Vendor, "id" | "slug" | "name" | "displayName">> = [],
): boolean {
  if (exception.type !== "founding-pitch") return false;
  if (
    isParkedDetailingPitchName(exception.entityLabel) ||
    PARKED_DETAILING_PITCH_NAMES.some((name) =>
      normalizeName(exception.title).includes(normalizeName(name)),
    )
  ) {
    return true;
  }
  const vendor = vendors.find((item) => item.id === exception.entityId);
  return isParkedDetailingVendor(vendor);
}

export function isOutreachParked(
  exception: Pick<ExceptionItem, "snoozedUntil" | "status">,
  today: string = todayIso(),
): boolean {
  const until = exception.snoozedUntil?.trim();
  if (!until) return false;
  return today < until;
}

export function applyDetailingOutreachPark<
  T extends {
    vendors: Vendor[];
    exceptions: ExceptionItem[];
  },
>(state: T, today: string = todayIso()): boolean {
  let changed = false;
  for (const exception of state.exceptions) {
    if (!isParkedDetailingPitch(exception, state.vendors)) continue;
    if (today < DETAILING_OUTREACH_PARK_UNTIL) {
      if (exception.snoozedUntil !== DETAILING_OUTREACH_PARK_UNTIL) {
        exception.snoozedUntil = DETAILING_OUTREACH_PARK_UNTIL;
        changed = true;
      }
      continue;
    }
    if (exception.snoozedUntil === DETAILING_OUTREACH_PARK_UNTIL) {
      exception.snoozedUntil = null;
      changed = true;
    }
  }
  return changed;
}

export function parkedDetailingPitchCount(
  exceptions: ExceptionItem[],
  vendors: Vendor[],
  today: string = todayIso(),
): number {
  return exceptions.filter(
    (exception) =>
      exception.status === "open" &&
      isParkedDetailingPitch(exception, vendors) &&
      isOutreachParked(exception, today),
  ).length;
}

export function activeFocusExceptions(
  exceptions: ExceptionItem[],
  vendors: Vendor[],
  today: string = todayIso(),
): ExceptionItem[] {
  return exceptions.filter((exception) => {
    if (!isOutreachParked(exception, today)) return true;
    return !isParkedDetailingPitch(exception, vendors);
  });
}

export function parkedUntilLabel(isoDate: string = DETAILING_OUTREACH_PARK_UNTIL): string {
  const utc = Date.parse(`${isoDate}T12:00:00.000Z`);
  if (!Number.isFinite(utc)) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  }).format(new Date(utc));
}

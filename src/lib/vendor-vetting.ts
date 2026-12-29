import { isCalendarDate, todayIso } from "@/lib/studio-dates";
import type { Vendor } from "@/lib/types";
import { hasRealFlLicense } from "@/lib/vendor-sanitize";

export type VettingVendor = Pick<
  Vendor,
  | "license"
  | "licenseVerifiedAt"
  | "licenseExpiresAt"
  | "licenseCheckNotes"
  | "coiCarrier"
  | "coiExpiresAt"
  | "coiVerifiedAt"
  | "coiNotes"
  | "reviewScanDone"
  | "reviewScanAt"
  | "reviewScanNotes"
  | "sealIssued"
>;

function dateOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return isCalendarDate(trimmed) ? trimmed : null;
}

export function licenseCheckPassed(vendor: VettingVendor, today: string = todayIso()): boolean {
  if (!hasRealFlLicense(vendor.license)) return false;
  if (!dateOrNull(vendor.licenseVerifiedAt)) return false;
  const expires = dateOrNull(vendor.licenseExpiresAt);
  if (expires && expires < today) return false;
  return true;
}

export function coiCheckPassed(vendor: VettingVendor, today: string = todayIso()): boolean {
  if (!vendor.coiCarrier?.trim()) return false;
  if (!dateOrNull(vendor.coiVerifiedAt)) return false;
  const expires = dateOrNull(vendor.coiExpiresAt);
  if (!expires || expires < today) return false;
  return true;
}

export function reviewScanPassed(vendor: VettingVendor): boolean {
  return vendor.reviewScanDone === true && Boolean(dateOrNull(vendor.reviewScanAt));
}

export function canIssueSeal(vendor: VettingVendor, today: string = todayIso()): boolean {
  return (
    licenseCheckPassed(vendor, today) &&
    coiCheckPassed(vendor, today) &&
    reviewScanPassed(vendor)
  );
}

export function sealIssueBlockReason(
  vendor: VettingVendor,
  today: string = todayIso(),
): string | null {
  if (!hasRealFlLicense(vendor.license) || !dateOrNull(vendor.licenseVerifiedAt)) {
    return "Seal stays closed until the DBPR or FDACS license number and verified date are recorded.";
  }
  const licenseExpires = dateOrNull(vendor.licenseExpiresAt);
  if (licenseExpires && licenseExpires < today) {
    return "Seal stays closed because the license has lapsed.";
  }
  if (!vendor.coiCarrier?.trim() || !dateOrNull(vendor.coiVerifiedAt) || !dateOrNull(vendor.coiExpiresAt)) {
    return "Seal stays closed until the COI carrier, verified date, and expiry are recorded.";
  }
  if ((dateOrNull(vendor.coiExpiresAt) ?? "") < today) {
    return "Seal stays closed because the COI has lapsed.";
  }
  if (!reviewScanPassed(vendor)) {
    return "Seal stays closed until the review scan is marked done with its date.";
  }
  return null;
}

export function assertSealIssuanceAllowed(
  next: Vendor,
  previous: Vendor | undefined,
  today: string = todayIso(),
): void {
  if (next.sealIssued !== true) return;
  if (previous?.sealIssued === true) return;
  const reason = sealIssueBlockReason(next, today);
  if (!reason) return;
  const error = new Error(reason) as Error & { status: number };
  error.status = 400;
  throw error;
}

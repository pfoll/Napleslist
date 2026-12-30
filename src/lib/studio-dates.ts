export const STUDIO_TIME_ZONE = "America/New_York";
/** Jan 15 Founding Class reopen, evaluated as a calendar date in America/New_York. */
export const FOUNDING_CLASS_DATE = "2027-01-15";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;

export function isCalendarDate(value: string | undefined | null): value is string {
  return Boolean(value && ISO_DATE.test(value));
}

export function todayIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STUDIO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatCalendarDate(
  value: string | undefined | null,
  empty = "none",
): string {
  if (!value) return empty;
  const trimmed = value.trim();
  if (!isCalendarDate(trimmed)) return trimmed || empty;
  return trimmed;
}

export function addCalendarDays(isoDate: string, days: number): string {
  const utc = Date.parse(`${isoDate}T00:00:00.000Z`);
  if (!Number.isFinite(utc)) return isoDate;
  return new Date(utc + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function addCalendarMonths(isoDate: string, months: number): string {
  if (!isCalendarDate(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split("-").map((part) => Number(part));
  const anchor = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const clamped = Math.min(day, lastDay);
  return new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), clamped),
  )
    .toISOString()
    .slice(0, 10);
}

export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const from = Date.parse(`${fromIso}T00:00:00.000Z`);
  const to = Date.parse(`${toIso}T00:00:00.000Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return 0;
  return Math.round((to - from) / MS_PER_DAY);
}

/**
 * Whole calendar days remaining until the Jan 15 Founding Class (America/New_York).
 * Uses YYYY-MM-DD calendar arithmetic so SSR (UTC process) and client (ET) agree.
 */
export function daysUntilFoundingClass(
  today: string = todayIso(),
  target: string = FOUNDING_CLASS_DATE,
): number {
  if (!isCalendarDate(today) || !isCalendarDate(target)) return 0;
  return Math.max(0, calendarDaysBetween(today, target));
}

export function followUpRelativeLabel(
  nextFollowUpDate: string | undefined,
  today: string,
): string {
  if (!isCalendarDate(nextFollowUpDate) || !isCalendarDate(today)) return "";
  if (nextFollowUpDate === today) return "Due today";
  if (nextFollowUpDate < today) {
    const days = calendarDaysBetween(nextFollowUpDate, today);
    return days === 1 ? "1 day overdue" : `${days} days overdue`;
  }
  return "";
}

export function formatStudioNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function reportingMonthLabel(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIME_ZONE,
    month: "long",
    year: "numeric",
  }).format(now);
}

export function formatStudioUsd(value: number): string {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatStudioDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIME_ZONE,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

/**
 * Format a real UTC instant in America/New_York via Intl only.
 * Do not apply manual offset math: Intl converts the instant correctly for EST/EDT.
 * Example: 2026-12-29T03:00:00Z -> "Dec 28, 10:00 PM ET".
 */
export function formatStudioLedgerDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TIME_ZONE,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
  return `${formatted} ET`;
}

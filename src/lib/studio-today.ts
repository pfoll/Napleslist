import {
  addCalendarDays,
  addCalendarMonths,
  calendarDaysBetween,
  isCalendarDate,
  todayIso,
} from "@/lib/studio-dates";
import { isPaidVendor } from "@/lib/vendor-stage-filter";
import type { StudioBatchState } from "@/lib/studio-ops-batch";
import type { RelationshipContact } from "@/lib/relationships";
import {
  isOutreachParked,
  isParkedDetailingVendor,
  resolveDetailingParkConfig,
} from "@/lib/outreach-park";
import type { Interaction, Vendor } from "@/lib/types";

export type TodayFollowUpKind =
  | "interaction"
  | "derived-outreach"
  | "relationship"
  | "exception"
  | "application"
  | "billing"
  | "license"
  | "coi"
  | "revoke"
  | "renewal";

export type TodayQueueItem = {
  id: string;
  vendorId: string | null;
  vendorSlug: string | null;
  label: string;
  subtitle: string;
  kind: TodayFollowUpKind;
  dueDate: string;
  overdue: boolean;
  interactionId?: string;
  relationshipId?: string;
  exceptionId?: string;
};

export type TodayAgenda = {
  today: string;
  callsDue: TodayQueueItem[];
  followUps: TodayQueueItem[];
  licenseAlerts: TodayQueueItem[];
  revokeTasks: TodayQueueItem[];
  renewalReminders: TodayQueueItem[];
  openReviews: TodayQueueItem[];
};

const UNANSWERED_OUTCOMES = new Set(["no_answer", "not_interested"]);

function effectiveFollowUpDate(
  interaction: Interaction,
  today: string,
): string | null {
  if (interaction.followUpCompletedAt) return null;
  const snooze = interaction.followUpSnoozedUntil?.trim();
  if (snooze && isCalendarDate(snooze) && today < snooze) return null;
  const next = interaction.nextStepDate?.trim();
  if (next && isCalendarDate(next)) return next;
  return null;
}

function vendorClosed(vendor: Vendor | undefined): boolean {
  if (!vendor) return false;
  return Boolean(vendor.doNotContact) || vendor.pipelineStage === "active-preferred";
}

function derivedUnansweredFollowUp(
  interaction: Interaction,
  today: string,
): string | null {
  if (interaction.direction !== "outbound") return null;
  if (!UNANSWERED_OUTCOMES.has(interaction.outcome)) return null;
  const touchDay = interaction.createdAt.slice(0, 10);
  if (!isCalendarDate(touchDay)) return null;
  const due = addCalendarDays(touchDay, 3);
  if (today < due) return null;
  if (interaction.followUpCompletedAt) return null;
  const snooze = interaction.followUpSnoozedUntil?.trim();
  if (snooze && isCalendarDate(snooze) && today < snooze) return null;
  return due;
}

function expiryAlertFor(
  vendor: Vendor,
  today: string,
  kind: "license" | "coi",
  expiresRaw: string | null | undefined,
  horizonDays = 45,
): TodayQueueItem | null {
  const expires = expiresRaw?.trim();
  if (!expires || !isCalendarDate(expires)) return null;
  const days = calendarDaysBetween(today, expires);
  if (days > horizonDays) return null;
  return {
    id: `${kind}-${vendor.id}`,
    vendorId: vendor.id,
    vendorSlug: vendor.slug,
    label: vendor.displayName,
    subtitle: kind === "license" ? `License expires ${expires}` : `COI expires ${expires}`,
    kind,
    dueDate: expires,
    overdue: expires < today,
  };
}

function revokeTaskFor(vendor: Vendor, today: string): TodayQueueItem | null {
  const lapsed: string[] = [];
  const licenseExpires = vendor.licenseExpiresAt?.trim();
  if (licenseExpires && isCalendarDate(licenseExpires)) {
    const revokeOn = addCalendarDays(licenseExpires, 14);
    if (today >= revokeOn) lapsed.push(`license expired ${licenseExpires}`);
  }
  const coiExpires = vendor.coiExpiresAt?.trim();
  if (coiExpires && isCalendarDate(coiExpires)) {
    const revokeOn = addCalendarDays(coiExpires, 14);
    if (today >= revokeOn) lapsed.push(`COI expired ${coiExpires}`);
  }
  if (lapsed.length === 0) return null;
  const dueCandidates = [licenseExpires, coiExpires]
    .filter((value): value is string => Boolean(value && isCalendarDate(value)))
    .map((value) => addCalendarDays(value, 14))
    .sort();
  return {
    id: `revoke-${vendor.id}`,
    vendorId: vendor.id,
    vendorSlug: vendor.slug,
    label: vendor.displayName,
    subtitle: `Revoke seal: ${lapsed.join("; ")}`,
    kind: "revoke",
    dueDate: dueCandidates[0] ?? today,
    overdue: true,
  };
}

function renewalReminderFor(vendor: Vendor, today: string): TodayQueueItem | null {
  if (!isPaidVendor(vendor)) return null;
  const activated = vendor.activatedAt?.trim();
  if (!activated || !isCalendarDate(activated)) return null;
  const termEnd = addCalendarMonths(activated, 12);
  const daysUntil = calendarDaysBetween(today, termEnd);
  if (daysUntil > 60) return null;
  const window = daysUntil > 30 ? 60 : 30;
  const dueDate = addCalendarDays(termEnd, -window);
  return {
    id: `renewal-${window}-${vendor.id}`,
    vendorId: vendor.id,
    vendorSlug: vendor.slug,
    label: vendor.displayName,
    subtitle: `Founding term ends ${termEnd}. ${window}-day renewal reminder.`,
    kind: "renewal",
    dueDate,
    overdue: today > termEnd,
  };
}

function dedupeByVendor(items: TodayQueueItem[]): TodayQueueItem[] {
  const seen = new Set<string>();
  const out: TodayQueueItem[] = [];
  for (const item of items) {
    const key = item.vendorId ?? item.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

export function buildTodayAgenda(input: {
  batch: StudioBatchState;
  relationships: RelationshipContact[];
  today?: string;
}): TodayAgenda {
  const today = input.today ?? todayIso();
  const vendors = input.batch.vendors ?? [];
  const vendorById = new Map(vendors.map((vendor) => [vendor.id, vendor]));
  const interactions = input.batch.interactions ?? [];
  const exceptions = input.batch.exceptions ?? [];
  const decisions = input.batch.decisions ?? [];
  const applications = input.batch.applications ?? [];
  const park = resolveDetailingParkConfig(input.batch.studioSettings);

  const followUps: TodayQueueItem[] = [];
  const callsDue: TodayQueueItem[] = [];
  const licenseAlerts: TodayQueueItem[] = [];
  const revokeTasks: TodayQueueItem[] = [];
  const renewalReminders: TodayQueueItem[] = [];
  const openReviews: TodayQueueItem[] = [];

  for (const interaction of interactions) {
    const vendor = vendorById.get(interaction.vendorId);
    if (vendorClosed(vendor)) continue;
    const due = effectiveFollowUpDate(interaction, today);
    if (due && due <= today) {
      followUps.push({
        id: `int-${interaction.id}`,
        vendorId: interaction.vendorId,
        vendorSlug: vendor?.slug ?? null,
        label: interaction.vendorName,
        subtitle: interaction.summary,
        kind: "interaction",
        dueDate: due,
        overdue: due < today,
        interactionId: interaction.id,
      });
    }
    const derivedDue = derivedUnansweredFollowUp(interaction, today);
    if (derivedDue && derivedDue <= today) {
      followUps.push({
        id: `derived-${interaction.id}`,
        vendorId: interaction.vendorId,
        vendorSlug: vendor?.slug ?? null,
        label: interaction.vendorName,
        subtitle: "Derived follow-up after unanswered outreach",
        kind: "derived-outreach",
        dueDate: derivedDue,
        overdue: derivedDue < today,
        interactionId: interaction.id,
      });
    }
    if (
      interaction.channel === "phone_call" &&
      interaction.nextStepDate === today &&
      !interaction.followUpCompletedAt
    ) {
      callsDue.push({
        id: `call-${interaction.id}`,
        vendorId: interaction.vendorId,
        vendorSlug: vendor?.slug ?? null,
        label: interaction.vendorName,
        subtitle: "Scheduled call follow-up",
        kind: "interaction",
        dueDate: today,
        overdue: false,
        interactionId: interaction.id,
      });
    }
  }

  for (const contact of input.relationships) {
    const due = contact.nextFollowUpDate?.trim();
    if (!due || !isCalendarDate(due) || due > today) continue;
    followUps.push({
      id: `rel-${contact.id}`,
      vendorId: null,
      vendorSlug: null,
      label: contact.name,
      subtitle: `${contact.org} · relationship follow-up`,
      kind: "relationship",
      dueDate: due,
      overdue: due < today,
      relationshipId: contact.id,
    });
  }

  for (const exception of exceptions) {
    if (exception.status !== "open") continue;
    const vendor = vendorById.get(exception.entityId);
    if (vendorClosed(vendor)) continue;
    if (isParkedDetailingVendor(vendor) && today < park.until) continue;
    if (isOutreachParked(exception, today)) continue;
    openReviews.push({
      id: `ex-${exception.id}`,
      vendorId: exception.entityId,
      vendorSlug: vendor?.slug ?? null,
      label: exception.entityLabel || exception.title,
      subtitle: exception.title,
      kind: "exception",
      dueDate: today,
      overdue: false,
      exceptionId: exception.id,
    });
  }

  for (const application of applications) {
    openReviews.push({
      id: `app-${application.id}`,
      vendorId: null,
      vendorSlug: application.vendorSlug ?? null,
      label: application.businessName || application.name,
      subtitle: `Application · ${application.kind}`,
      kind: "application",
      dueDate: application.createdAt.slice(0, 10) || today,
      overdue: false,
    });
  }

  for (const vendor of vendors) {
    const flags = vendor.billingReviewFlags ?? [];
    if (flags.length === 0) continue;
    openReviews.push({
      id: `bill-${vendor.id}`,
      vendorId: vendor.id,
      vendorSlug: vendor.slug,
      label: vendor.displayName,
      subtitle: `Billing review · ${flags.join(", ")}`,
      kind: "billing",
      dueDate: today,
      overdue: true,
    });
    const license = expiryAlertFor(vendor, today, "license", vendor.licenseExpiresAt);
    if (license) licenseAlerts.push(license);
    const coi = expiryAlertFor(vendor, today, "coi", vendor.coiExpiresAt);
    if (coi) licenseAlerts.push(coi);
  }

  for (const vendor of vendors) {
    if (!licenseAlerts.some((item) => item.id === `license-${vendor.id}`)) {
      const license = expiryAlertFor(vendor, today, "license", vendor.licenseExpiresAt);
      if (license) licenseAlerts.push(license);
    }
    if (!licenseAlerts.some((item) => item.id === `coi-${vendor.id}`)) {
      const coi = expiryAlertFor(vendor, today, "coi", vendor.coiExpiresAt);
      if (coi) licenseAlerts.push(coi);
    }
    const revoke = revokeTaskFor(vendor, today);
    if (revoke) revokeTasks.push(revoke);
    const renewal = renewalReminderFor(vendor, today);
    if (renewal) renewalReminders.push(renewal);
  }

  const dispatchedDecisions = decisions.filter((row) => row.agentStatus === "dispatched");
  for (const decision of dispatchedDecisions) {
    const vendor = vendorById.get(decision.entityId);
    if (vendorClosed(vendor)) continue;
    openReviews.push({
      id: `dec-${decision.id}`,
      vendorId: decision.entityId,
      vendorSlug: vendor?.slug ?? null,
      label: vendor?.displayName ?? decision.entityId,
      subtitle: "Open decision review",
      kind: "exception",
      dueDate: today,
      overdue: false,
      exceptionId: decision.exceptionId,
    });
  }

  return {
    today,
    callsDue: dedupeByVendor(callsDue),
    followUps: dedupeByVendor(followUps).sort((a, b) =>
      a.dueDate.localeCompare(b.dueDate),
    ),
    licenseAlerts: licenseAlerts.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    revokeTasks: revokeTasks.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    renewalReminders: renewalReminders.sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    openReviews: dedupeByVendor(openReviews),
  };
}

export function snoozeFollowUpDate(
  from: string,
  option: "1d" | "3d" | "1w" | "custom",
  customDate?: string,
): string {
  if (option === "custom" && customDate && isCalendarDate(customDate)) return customDate;
  if (option === "1d") return addCalendarDays(from, 1);
  if (option === "3d") return addCalendarDays(from, 3);
  if (option === "1w") return addCalendarDays(from, 7);
  return addCalendarDays(from, 1);
}

export function suggestedCallFollowUpDate(today: string = todayIso()): string {
  return addCalendarDays(today, 3);
}
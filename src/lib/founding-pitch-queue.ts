import { scarcityGrid } from "@/lib/scarcity";
import type { ExceptionItem, ExceptionStatus, Vendor } from "@/lib/types";
import { vendorStageLabel } from "@/lib/vendor-stage-filter";

const ACTED_ON_STATUSES = new Set<ExceptionStatus>([
  "approved",
  "modified",
  "deferred",
  "rejected",
]);

export type FoundingPitchQueueState = {
  vendors: Vendor[];
  exceptions: ExceptionItem[];
};

export function foundingPitchStableId(slug: string): string {
  return `ex-founding-${slug}`;
}

export function isFoundingPitchCandidate(vendor: Vendor): boolean {
  return (
    vendor.pipelineStage === "founding-pitch" &&
    vendor.listingTier === "basic" &&
    !vendor.demandCategory
  );
}

export function relatedFoundingPitchExceptions(
  vendor: Vendor,
  exceptions: ExceptionItem[],
): ExceptionItem[] {
  const stableId = foundingPitchStableId(vendor.slug);
  return exceptions.filter(
    (exception) =>
      exception.id === stableId ||
      String(exception.id ?? "").startsWith(`${stableId}-`) ||
      (exception.entityId === vendor.id &&
        exception.reasonCode !== "DEMAND_RADAR_PROSPECT" &&
        exception.type === "founding-pitch"),
  );
}

function isActedOnFoundingPitch(exception: ExceptionItem): boolean {
  return ACTED_ON_STATUSES.has(exception.status) || exception.agentStatus === "completed";
}

function isRespawnedFoundingPitchId(exceptionId: string, stableId: string): boolean {
  return String(exceptionId ?? "").startsWith(`${stableId}-`);
}

export function foundingPitchException(vendor: Vendor, vendors: Vendor[]): ExceptionItem {
  const seats = scarcityGrid(vendors).find((row) => row.category === vendor.category);
  const anchorsOpen = seats?.anchorsOpen ?? 1;
  const preferredOpen = seats?.preferredOpen ?? 3;
  return {
    id: foundingPitchStableId(vendor.slug),
    type: "founding-pitch",
    entityId: vendor.id,
    entityLabel: vendor.displayName,
    title: `${vendor.displayName} is ready for a founding pitch`,
    why: `${vendor.displayName} is a basic ${vendor.category} listing in the ${vendorStageLabel("founding-pitch")} pipeline and does not yet have an open outreach exception. ${vendor.category} still has ${anchorsOpen} Anchor and ${preferredOpen} Preferred seats open.`,
    confidence: 0.86,
    evidence: [
      { label: "Public profile", href: `/services/${vendor.slug}` },
      { label: "Vendor pipeline", href: "/admin/vendors" },
    ],
    impact: `Founding outreach · ${vendor.category}`,
    revenueImpact: anchorsOpen > 0 ? 349 : 99,
    recommendation:
      "Approve and execute founding outreach. Lead with the Exclusive Category Anchor if the seat is open, otherwise the $99/mo founding Preferred offer.",
    status: "open",
    reasonCode: anchorsOpen > 0 ? "REV_ANCHOR_READY" : "REV_FOUNDING_BATCH",
    scoring: {
      mrrAtStake: anchorsOpen > 0 ? 349 : 99,
      dealKind: anchorsOpen > 0 ? "anchor" : "preferred",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: false,
      hoursToDeadline: 72,
      ownerOperated: true,
      liveProfile: Boolean(vendor.website || vendor.phone),
      unverified: !vendor.verifiedLicense,
      anchorsOpen,
      preferredOpen,
      lastPreferredSeat: preferredOpen === 1,
      effortMinutes: 15,
      listingTier: "basic",
      demandCategory: vendor.demandCategory ?? null,
      vendorCategory: vendor.category,
      vendorServices: vendor.services,
    },
    agentStatus: "idle",
  };
}

function closeOpenFoundingPitchDuplicates(
  openRelated: ExceptionItem[],
  shouldClose: (exception: ExceptionItem) => boolean,
): boolean {
  let changed = false;
  for (const extra of openRelated) {
    if (!shouldClose(extra) || extra.status !== "open") continue;
    extra.status = "deferred";
    changed = true;
  }
  return changed;
}

function refreshFoundingPitchCopy(keeper: ExceptionItem, vendor: Vendor, vendors: Vendor[]): boolean {
  const fresh = foundingPitchException(vendor, vendors);
  let changed = false;
  if (keeper.entityId !== vendor.id) {
    keeper.entityId = vendor.id;
    changed = true;
  }
  if (keeper.entityLabel !== vendor.displayName) {
    keeper.entityLabel = vendor.displayName;
    changed = true;
  }
  if (keeper.title !== fresh.title) {
    keeper.title = fresh.title;
    changed = true;
  }
  // Why now must track the vendor's live category (never a stale trade label).
  if (keeper.why !== fresh.why) {
    keeper.why = fresh.why;
    changed = true;
  }
  if (keeper.scoring?.vendorCategory !== vendor.category) {
    keeper.scoring = {
      ...keeper.scoring,
      vendorCategory: vendor.category,
      vendorServices: vendor.services,
    };
    changed = true;
  }
  return changed;
}

function keepSingleOpenFoundingPitch(
  vendor: Vendor,
  openRelated: ExceptionItem[],
  vendors: Vendor[],
): boolean {
  let changed = false;
  const stableId = foundingPitchStableId(vendor.slug);
  const keeper = openRelated.find((exception) => exception.id === stableId) ?? openRelated[0];
  changed = refreshFoundingPitchCopy(keeper, vendor, vendors) || changed;
  for (const extra of openRelated) {
    if (extra.id !== keeper.id) {
      extra.status = "deferred";
      changed = true;
    }
  }
  return changed;
}

export function ensureFoundingPitchExceptions(state: FoundingPitchQueueState): boolean {
  let changed = false;
  for (const vendor of state.vendors) {
    if (!isFoundingPitchCandidate(vendor)) {
      continue;
    }

    const stableId = foundingPitchStableId(vendor.slug);
    const related = relatedFoundingPitchExceptions(vendor, state.exceptions);
    const actedOnRelated = related.filter(isActedOnFoundingPitch);
    const openRelated = related.filter((exception) => exception.status === "open");
    const patrickActed = actedOnRelated.some(
      (exception) =>
        exception.status === "approved" ||
        exception.status === "rejected" ||
        exception.status === "modified" ||
        exception.agentStatus === "completed",
    );
    const patrickDeferred = actedOnRelated.some((exception) => exception.status === "deferred");

    if (patrickActed) {
      changed =
        closeOpenFoundingPitchDuplicates(openRelated, () => true) || changed;
      continue;
    }

    if (patrickDeferred) {
      changed =
        closeOpenFoundingPitchDuplicates(openRelated, (exception) =>
          isRespawnedFoundingPitchId(exception.id, stableId),
        ) || changed;
      const remainingOpen = related.filter((exception) => exception.status === "open");
      if (remainingOpen.length > 1) {
        changed = keepSingleOpenFoundingPitch(vendor, remainingOpen, state.vendors) || changed;
      } else if (remainingOpen.length === 1) {
        const keeper = remainingOpen[0];
        changed = refreshFoundingPitchCopy(keeper, vendor, state.vendors) || changed;
      }
      continue;
    }

    if (openRelated.length) {
      changed = keepSingleOpenFoundingPitch(vendor, openRelated, state.vendors) || changed;
      continue;
    }

    if (related.length) {
      continue;
    }

    const existing = state.exceptions.find((exception) => exception.id === stableId);
    const exception = foundingPitchException(vendor, state.vendors);
    if (existing) {
      exception.id = `${stableId}-${Date.now()}`;
    }
    state.exceptions.unshift(exception);
    changed = true;
  }
  return changed;
}

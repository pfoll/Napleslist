import {
  enrichDemandRadar,
  loadDemandRadar,
  matchDemandCategory,
  maxCommercialValue,
  phoneHrefFrom,
  saveDemandRadar,
  slugifyVendorName,
  toDemandRadarSignals,
  type DemandRadarMatrix,
  type DemandRadarProspect,
  type MarketSignalContext,
} from "@/lib/demand-radar";
import {
  addException,
  getVendorBySlug,
  listExceptions,
  listQuoteRequests,
  listVendors,
  upsertVendor,
} from "@/lib/store";
import type { ExceptionItem, Vendor } from "@/lib/types";

export async function loadMarketSignalContext(): Promise<MarketSignalContext> {
  const [matrix, quoteRequests, vendors] = await Promise.all([
    loadDemandRadar(),
    listQuoteRequests(),
    listVendors(),
  ]);
  const signals = toDemandRadarSignals(matrix, quoteRequests, vendors);
  return {
    signals,
    maxCommercialValue: maxCommercialValue(signals),
  };
}

export async function loadEnrichedDemandRadar() {
  const [matrix, quoteRequests, vendors] = await Promise.all([
    loadDemandRadar(),
    listQuoteRequests(),
    listVendors(),
  ]);
  return enrichDemandRadar(matrix, quoteRequests, vendors);
}

export async function persistDemandRadar(matrix: DemandRadarMatrix) {
  return saveDemandRadar(matrix);
}

function namesMatch(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function phonesMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const left = a.replace(/\D/g, "");
  const right = b.replace(/\D/g, "");
  return Boolean(left) && left === right;
}

export async function promoteDemandRadarProspect(input: {
  category: string;
  prospect: Pick<DemandRadarProspect, "name" | "rating" | "reviews" | "website" | "phone">;
}): Promise<{ vendor: Vendor; exception: ExceptionItem; createdVendor: boolean; createdException: boolean }> {
  const vendors = await listVendors();
  const slug = slugifyVendorName(input.prospect.name);
  const existing =
    vendors.find((vendor) => vendor.slug === slug) ??
    vendors.find((vendor) => namesMatch(vendor.displayName, input.prospect.name) || namesMatch(vendor.name, input.prospect.name)) ??
    vendors.find((vendor) => phonesMatch(vendor.phone, input.prospect.phone)) ??
    (await getVendorBySlug(slug));

  const vendor: Vendor = existing
    ? {
        ...existing,
        pipelineStage: existing.pipelineStage === "spotted" || existing.pipelineStage === "researched"
          ? "founding-pitch"
          : existing.pipelineStage,
        demandCategory: input.category,
        website: existing.website ?? input.prospect.website ?? null,
        phone: existing.phone ?? input.prospect.phone ?? null,
        phoneHref: existing.phoneHref ?? phoneHrefFrom(input.prospect.phone),
      }
    : {
        id: `v-radar-${slug}`,
        slug,
        name: input.prospect.name,
        displayName: input.prospect.name,
        category: input.category,
        services: [input.category],
        website: input.prospect.website ?? null,
        phone: input.prospect.phone ?? null,
        phoneHref: phoneHrefFrom(input.prospect.phone),
        email: null,
        address: null,
        serviceArea: "Naples, FL",
        hours: null,
        founded: null,
        license: null,
        blurb: `${input.prospect.name} is a Naples ${input.category} operator identified by Demand Radar as a sweet-spot prospect (${input.prospect.rating.toFixed(1)}★, ${input.prospect.reviews} reviews).`,
        listingTier: "basic",
        preferred: false,
        claimed: false,
        pipelineStage: "founding-pitch",
        mrr: 0,
        verifiedLicense: false,
        demandCategory: input.category,
      };

  const savedVendor = await upsertVendor(vendor);
  const exceptions = await listExceptions();
  const exceptionId = `ex-radar-${savedVendor.slug}`;
  const existingException = exceptions.find(
    (item) => item.id === exceptionId || (item.reasonCode === "DEMAND_RADAR_PROSPECT" && item.entityId === savedVendor.id),
  );
  if (existingException) {
    return {
      vendor: savedVendor,
      exception: existingException,
      createdVendor: !existing,
      createdException: false,
    };
  }

  const matched = matchDemandCategory(savedVendor.category, savedVendor.services, [{ category: input.category }]);
  const exception: ExceptionItem = {
    id: exceptionId,
    type: "founding-pitch",
    entityId: savedVendor.id,
    entityLabel: savedVendor.displayName,
    title: `${savedVendor.displayName} is a Demand Radar outreach prospect`,
    why: `${savedVendor.displayName} sits in the ${input.category} sweet spot (${input.prospect.rating.toFixed(1)}★, ${input.prospect.reviews} reviews). Demand Radar flagged this trade for exclusive lead rental and Anchor / Preferred monetization.`,
    confidence: 0.9,
    evidence: [
      { label: "Demand Radar", href: "/admin/demand-radar" },
      { label: "Vendor pipeline", href: "/admin/vendors" },
      ...(savedVendor.website ? [{ label: "Prospect website", href: savedVendor.website }] : []),
    ],
    impact: `Demand ownership · ${input.category}`,
    revenueImpact: 349,
    recommendation:
      "Open founding outreach for an exclusive Category Anchor or Preferred lead-rental seat. Confirm licensing, live reviews, and contact details before the pitch.",
    status: "open",
    reasonCode: "DEMAND_RADAR_PROSPECT",
    scoring: {
      mrrAtStake: 349,
      dealKind: "anchor",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: input.prospect.rating < 4.7,
      preferredListing: false,
      hoursToDeadline: 48,
      ownerOperated: true,
      liveProfile: Boolean(savedVendor.website || savedVendor.phone),
      unverified: true,
      anchorsOpen: 1,
      preferredOpen: 3,
      lastPreferredSeat: false,
      effortMinutes: 15,
      listingTier: "basic",
      demandCategory: matched ?? input.category,
      vendorCategory: savedVendor.category,
      vendorServices: savedVendor.services,
    },
    agentStatus: "idle",
  };

  await addException(exception);
  return {
    vendor: savedVendor,
    exception,
    createdVendor: !existing,
    createdException: true,
  };
}

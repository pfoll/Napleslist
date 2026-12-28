import { pricing } from "@/config/pricing";
import {
  COLLIER_COUNTY_CPC_ROWS,
  COLLIER_CPC_SNAPSHOT,
  type CollierCountyCpcRow,
} from "@/data/collier-county-cpc";
import type { DemandRadarMatrix } from "@/lib/demand-radar";
import {
  formatStudioUsd,
  reportingMonthLabel,
} from "@/lib/studio-dates";
import { STUDIO_FOUNDER_FROM } from "@/lib/studio-outreach";
import type { ProvenanceTag } from "@/lib/studio-provenance";
import type { ListingTier, Vendor, VendorEventCounters } from "@/lib/types";

export const PREFERRED_BADGE_URL =
  "https://napleslist.com/badges/naples-list-preferred-vendor-2027-light.png";

export const HEY_DRAFT_ACCOUNT = "920196";

export const ZERO_ACTIVITY_NOTE =
  "Live tracking has not recorded homeowner actions yet this month. Observed counts stay at zero. No Google Ads equivalent or ROI multiple is estimated from zero activity.";

export const ZERO_HIGH_INTENT_NOTE =
  "Live tracking has not recorded high-intent homeowner actions yet this month. Profile views are shown as observed. No Google Ads equivalent or ROI multiple is estimated from zero high-intent actions.";

export type CategoryCpcInput = CollierCountyCpcRow[] | DemandRadarMatrix | null | undefined;

export type VendorRoiSeatPrice = {
  amount: number;
  label: string;
  isReference: boolean;
};

export type VendorRoiReceipt = {
  reportingMonth: string;
  vendorName: string;
  vendorSlug: string;
  listingTier: ListingTier;
  observed: {
    profileViews: number;
    phoneCalls: number;
    websiteClicks: number;
    quoteRequests: number;
    totalHighIntentActions: number;
    provenance: ProvenanceTag;
    highIntentProvenance: ProvenanceTag;
  };
  modeled: {
    matchedCategory: string | null;
    categoryCpc: number | null;
    matchNote: string;
    estimatedGoogleAdsValue: number | null;
    formula: string;
    seatPrice: VendorRoiSeatPrice;
    comparisonNote: string;
    provenance: ProvenanceTag;
    snapshot: string;
  };
  calculated: {
    roiMultiple: number | null;
    roiMultipleLabel: string;
    formula: string;
    provenance: ProvenanceTag;
  };
  zeroActivity: boolean;
  zeroActivityNote: string | null;
  copyText: string;
  heyDraft: {
    from: string;
    account: string;
    to: string;
    subject: string;
    body: string;
  };
};

const ROI_CATEGORY_HINTS: Array<{ needles: string[]; category: string }> = [
  { needles: ["water damage"], category: "Water damage restoration" },
  { needles: ["mold"], category: "Mold inspection & remediation" },
  { needles: ["air duct", "dryer vent"], category: "Air duct & dryer vent cleaning" },
  { needles: ["hvac", "ac repair", "air conditioning"], category: "HVAC repair & replacement" },
  { needles: ["painting", "painter"], category: "Exterior house painting" },
  { needles: ["hurricane shutter"], category: "Hurricane shutter repair" },
  { needles: ["impact window"], category: "Impact windows & doors" },
  { needles: ["outdoor lighting", "landscape lighting"], category: "Permanent outdoor / architectural lighting" },
  { needles: ["paver"], category: "Paver sealing & restoration" },
  { needles: ["pool service", "pool maintenance"], category: "Pool service & weekly maintenance" },
  { needles: ["pool resurfac"], category: "Pool resurfacing & remodeling" },
  { needles: ["pool heater"], category: "Pool heater & automation repair" },
  { needles: ["pool"], category: "Pool service & weekly maintenance" },
  { needles: ["roof"], category: "Roof repair & tile roof cleaning" },
  { needles: ["pest"], category: "Pest control & mosquito misting" },
  { needles: ["remodel"], category: "Kitchen & bath remodeling" },
  { needles: ["landscape", "lawn", "irrigation"], category: "Landscape design & irrigation repair" },
  { needles: ["pressure wash", "soft wash", "house pressure"], category: "Soft wash & house pressure washing" },
  { needles: ["generator"], category: "Whole-home generator installation & service" },
  { needles: ["ceramic coating", "mobile detailing"], category: "Luxury car mobile detailing / ceramic coating" },
];

export function listingTierLabel(tier: ListingTier): string {
  if (tier === "anchor") return "Category Anchor";
  if (tier === "preferred") return "Preferred Vendor";
  return "Free Directory Listing";
}

export function vendorProfileUrl(slug: string): string {
  return `https://napleslist.com/services/${slug}`;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function asCpcRows(categoryCpc: CategoryCpcInput): CollierCountyCpcRow[] {
  if (!categoryCpc) return COLLIER_COUNTY_CPC_ROWS;
  if (Array.isArray(categoryCpc)) {
    return categoryCpc.length > 0 ? categoryCpc : COLLIER_COUNTY_CPC_ROWS;
  }
  if (Array.isArray(categoryCpc.categories) && categoryCpc.categories.length > 0) {
    return categoryCpc.categories.map((row) => ({
      category: row.category,
      cpc:
        row.demand.cpc_used_for_commercial_value > 0
          ? row.demand.cpc_used_for_commercial_value
          : snapshotCpcFor(row.category),
    }));
  }
  return COLLIER_COUNTY_CPC_ROWS;
}

function snapshotCpcFor(category: string): number | null {
  const needle = normalizeToken(category);
  return (
    COLLIER_COUNTY_CPC_ROWS.find((row) => normalizeToken(row.category) === needle)?.cpc ??
    null
  );
}

export function resolveCategoryCpcRows(
  categoryCpc?: CategoryCpcInput,
): CollierCountyCpcRow[] {
  return asCpcRows(categoryCpc);
}

function findRow(
  rows: CollierCountyCpcRow[],
  category: string | null | undefined,
): CollierCountyCpcRow | null {
  if (!category) return null;
  const needle = normalizeToken(category);
  return rows.find((row) => normalizeToken(row.category) === needle) ?? null;
}

function hintMatch(
  haystack: string,
  rows: CollierCountyCpcRow[],
): CollierCountyCpcRow | null {
  const token = normalizeToken(haystack);
  if (!token) return null;
  for (const hint of ROI_CATEGORY_HINTS) {
    if (hint.needles.some((needle) => token.includes(needle))) {
      const row = findRow(rows, hint.category);
      if (row) return row;
    }
  }
  return null;
}

export function matchVendorCategoryCpc(
  vendor: Pick<Vendor, "category" | "services" | "demandCategory">,
  categoryCpc?: CategoryCpcInput,
): {
  matchedCategory: string | null;
  categoryCpc: number | null;
  matchNote: string;
} {
  const rows = asCpcRows(categoryCpc);
  const demandHit = findRow(rows, vendor.demandCategory);
  const categoryHit =
    demandHit ??
    findRow(rows, vendor.category) ??
    hintMatch(vendor.category ?? "", rows);

  const serviceHit = hintMatch((vendor.services ?? []).join(" "), rows);
  const matched = categoryHit ?? serviceHit;

  if (!matched) {
    return {
      matchedCategory: null,
      categoryCpc: null,
      matchNote: `No Collier County CPC match for ${vendor.category || "this category"}. Modeled Google Ads value is unavailable.`,
    };
  }

  if (matched.cpc == null || matched.cpc <= 0) {
    return {
      matchedCategory: matched.category,
      categoryCpc: null,
      matchNote: `Matched ${matched.category}, but the Collier County Demand Radar snapshot has no CPC for that category.`,
    };
  }

  return {
    matchedCategory: matched.category,
    categoryCpc: matched.cpc,
    matchNote: `Matched ${matched.category} at ${formatStudioUsd(matched.cpc)}/click from the Collier County Demand Radar CPC matrix (DataForSEO snapshot ${COLLIER_CPC_SNAPSHOT}).`,
  };
}

export function vendorSeatPrice(
  vendor: Pick<Vendor, "listingTier" | "mrr" | "claimed" | "pipelineStage">,
): VendorRoiSeatPrice {
  if (vendor.listingTier === "anchor") {
    const amount =
      vendor.mrr >= pricing.anchor.monthly
        ? pricing.anchor.monthly
        : pricing.anchor.foundingMonthly;
    return {
      amount,
      label: `$${amount}/mo Anchor`,
      isReference: false,
    };
  }

  if (vendor.listingTier === "preferred") {
    if (vendor.mrr >= pricing.preferred.monthly) {
      return {
        amount: pricing.preferred.monthly,
        label: `$${pricing.preferred.monthly}/mo Standard Preferred`,
        isReference: false,
      };
    }
    return {
      amount: pricing.preferred.foundingMonthly,
      label: `$${pricing.preferred.foundingMonthly}/mo Founding Preferred`,
      isReference: false,
    };
  }

  return {
    amount: pricing.preferred.foundingMonthly,
    label: `$${pricing.preferred.foundingMonthly}/mo Founding Preferred reference for unclaimed/prospect listings`,
    isReference: true,
  };
}

function highIntentActions(
  counters: Pick<
    VendorEventCounters,
    "call_clicks" | "website_clicks" | "quote_requests"
  >,
): number {
  return counters.call_clicks + counters.website_clicks + counters.quote_requests;
}

function formatMultiple(value: number): string {
  return `${value.toFixed(1)}x Google Ads value`;
}

function observedProvenance(): ProvenanceTag {
  return {
    kind: "Observed",
    title:
      "Observed: Live Studio /api/vendor-events counters for profile views, phone calls, website clicks, and homeowner quote requests. Future PostHog and Quo will extend this feed.",
  };
}

function highIntentProvenance(): ProvenanceTag {
  return {
    kind: "Observed",
    title:
      "Observed: Total High-Intent Actions = Phone Calls + Website Clicks + Homeowner Quote Requests.",
  };
}

function modeledProvenance(formula: string): ProvenanceTag {
  return {
    kind: "Modeled",
    title: `Modeled: ${formula} DataForSEO Collier County CPC snapshot ${COLLIER_CPC_SNAPSHOT}.`,
  };
}

function calculatedProvenance(formula: string): ProvenanceTag {
  return {
    kind: "Calculated",
    title: `Calculated: ${formula}`,
  };
}

function buildCopyText(receipt: Omit<VendorRoiReceipt, "copyText" | "heyDraft">): string {
  const lines = [
    receipt.vendorName,
    `Naples List Monthly Vendor ROI Receipt for ${receipt.reportingMonth}`,
    "",
    "Observed",
    `Profile Views: ${receipt.observed.profileViews}`,
    `Phone Calls: ${receipt.observed.phoneCalls}`,
    `Website Clicks: ${receipt.observed.websiteClicks}`,
    `Homeowner Quote Requests: ${receipt.observed.quoteRequests}`,
    `Total High-Intent Actions: ${receipt.observed.totalHighIntentActions}`,
    "",
    "Modeled",
    receipt.modeled.matchNote,
    receipt.modeled.formula,
    `Seat price: ${receipt.modeled.seatPrice.label}`,
    receipt.modeled.comparisonNote,
    "",
    "Calculated",
    receipt.calculated.roiMultipleLabel,
    receipt.calculated.formula,
  ];
  if (receipt.zeroActivityNote) {
    lines.push("", receipt.zeroActivityNote);
  }
  lines.push("", `Live profile: ${vendorProfileUrl(receipt.vendorSlug)}`);
  return lines.join("\n");
}

export function buildVendorRoiHeyDraft(
  receipt: Pick<
    VendorRoiReceipt,
    | "reportingMonth"
    | "vendorName"
    | "observed"
    | "modeled"
    | "calculated"
    | "zeroActivityNote"
  >,
  to = "",
): VendorRoiReceipt["heyDraft"] {
  const subject = `${receipt.reportingMonth} ROI receipt for ${receipt.vendorName}`;
  const bodyLines = [
    `From: ${STUDIO_FOUNDER_FROM}`,
    "",
    `${receipt.vendorName},`,
    "",
    `Here is the ${receipt.reportingMonth} Naples List ROI receipt.`,
    "",
    "Observed this month:",
    `Profile Views: ${receipt.observed.profileViews}`,
    `Phone Calls: ${receipt.observed.phoneCalls}`,
    `Website Clicks: ${receipt.observed.websiteClicks}`,
    `Homeowner Quote Requests: ${receipt.observed.quoteRequests}`,
    `Total High-Intent Actions: ${receipt.observed.totalHighIntentActions}`,
    "",
    "Modeled Collier County Google Ads click equivalent:",
    receipt.modeled.matchNote,
    receipt.modeled.formula,
    `Seat price: ${receipt.modeled.seatPrice.label}`,
    receipt.modeled.comparisonNote,
    "",
    "Calculated:",
    receipt.calculated.roiMultipleLabel,
    receipt.calculated.formula,
  ];
  if (receipt.zeroActivityNote) {
    bodyLines.push("", receipt.zeroActivityNote);
  }
  bodyLines.push(
    "",
    "These figures stay honest. Observed counts come from live listing tracking. Modeled value uses the Collier County CPC snapshot. Nothing in this draft has been sent.",
    "",
    "Patrick",
    "Naples List",
  );
  return {
    from: STUDIO_FOUNDER_FROM,
    account: HEY_DRAFT_ACCOUNT,
    to,
    subject,
    body: bodyLines.join("\n"),
  };
}

export function buildVendorRoiReceipt(
  vendor: Pick<
    Vendor,
    | "displayName"
    | "slug"
    | "listingTier"
    | "category"
    | "services"
    | "demandCategory"
    | "mrr"
    | "claimed"
    | "pipelineStage"
    | "email"
  >,
  events: Pick<
    VendorEventCounters,
    "profile_views" | "call_clicks" | "website_clicks" | "quote_requests"
  >,
  categoryCpc?: CategoryCpcInput,
  reportingMonth: string = reportingMonthLabel(),
): VendorRoiReceipt {
  const profileViews = Math.max(0, events.profile_views || 0);
  const phoneCalls = Math.max(0, events.call_clicks || 0);
  const websiteClicks = Math.max(0, events.website_clicks || 0);
  const quoteRequests = Math.max(0, events.quote_requests || 0);
  const totalHighIntentActions = highIntentActions({
    call_clicks: phoneCalls,
    website_clicks: websiteClicks,
    quote_requests: quoteRequests,
  });
  const match = matchVendorCategoryCpc(vendor, categoryCpc);
  const seatPrice = vendorSeatPrice(vendor);
  const zeroHighIntent = totalHighIntentActions === 0;
  const zeroViews = profileViews === 0;
  const zeroActivity = zeroHighIntent || zeroViews;
  const zeroActivityNote = zeroHighIntent
    ? zeroViews
      ? ZERO_ACTIVITY_NOTE
      : ZERO_HIGH_INTENT_NOTE
    : zeroViews
      ? ZERO_ACTIVITY_NOTE
      : null;

  let estimatedGoogleAdsValue: number | null = null;
  let modeledFormula = "Modeled Google Ads value is unavailable without a matched CPC.";
  if (match.categoryCpc != null) {
    estimatedGoogleAdsValue = Number(
      (match.categoryCpc * totalHighIntentActions).toFixed(2),
    );
    const actionLabel =
      totalHighIntentActions === 1 ? "high-intent action" : "high-intent actions";
    modeledFormula = `${totalHighIntentActions} ${actionLabel} x ${formatStudioUsd(match.categoryCpc)}/click = ${formatStudioUsd(estimatedGoogleAdsValue)}`;
  }

  const comparisonNote = match.categoryCpc
    ? `Compared with ${seatPrice.label}.`
    : `Seat price remains ${seatPrice.label}.`;

  let roiMultiple: number | null = null;
  let roiMultipleLabel = "No ROI multiple. High-intent actions are zero this month.";
  let calculatedFormula =
    "Net ROI Multiple = Estimated Equivalent Google Ads Value / monthly seat price. A multiple is shown only when high-intent actions are above zero.";
  if (
    !zeroHighIntent &&
    estimatedGoogleAdsValue != null &&
    seatPrice.amount > 0
  ) {
    roiMultiple = Number((estimatedGoogleAdsValue / seatPrice.amount).toFixed(1));
    roiMultipleLabel = formatMultiple(roiMultiple);
    calculatedFormula = `${formatStudioUsd(estimatedGoogleAdsValue)} / ${formatStudioUsd(seatPrice.amount)} = ${roiMultipleLabel}`;
  } else if (zeroHighIntent) {
    roiMultipleLabel = "No ROI multiple. High-intent actions are zero this month.";
  } else if (estimatedGoogleAdsValue == null) {
    roiMultipleLabel = "No ROI multiple. Category CPC is unavailable.";
    calculatedFormula =
      "Net ROI Multiple needs a matched Collier County CPC and a monthly seat price.";
  }

  const core = {
    reportingMonth,
    vendorName: vendor.displayName,
    vendorSlug: vendor.slug,
    listingTier: vendor.listingTier,
    observed: {
      profileViews,
      phoneCalls,
      websiteClicks,
      quoteRequests,
      totalHighIntentActions,
      provenance: observedProvenance(),
      highIntentProvenance: highIntentProvenance(),
    },
    modeled: {
      matchedCategory: match.matchedCategory,
      categoryCpc: match.categoryCpc,
      matchNote: match.matchNote,
      estimatedGoogleAdsValue,
      formula: modeledFormula,
      seatPrice,
      comparisonNote,
      provenance: modeledProvenance(modeledFormula),
      snapshot: COLLIER_CPC_SNAPSHOT,
    },
    calculated: {
      roiMultiple,
      roiMultipleLabel,
      formula: calculatedFormula,
      provenance: calculatedProvenance(calculatedFormula),
    },
    zeroActivity,
    zeroActivityNote,
  };

  const copyText = buildCopyText(core);
  return {
    ...core,
    copyText,
    heyDraft: buildVendorRoiHeyDraft(core, vendor.email ?? ""),
  };
}

export function formatMonthlyRoiReceipt(
  vendor: Pick<
    Vendor,
    | "displayName"
    | "slug"
    | "listingTier"
    | "category"
    | "services"
    | "demandCategory"
    | "mrr"
    | "claimed"
    | "pipelineStage"
    | "email"
  >,
  counters: Pick<
    VendorEventCounters,
    "profile_views" | "call_clicks" | "website_clicks" | "quote_requests"
  >,
  categoryCpc?: CategoryCpcInput,
  reportingMonth?: string,
): string {
  return buildVendorRoiReceipt(vendor, counters, categoryCpc, reportingMonth).copyText;
}

export function roiReceiptVisibleCopy(receipt: VendorRoiReceipt): string {
  return [
    receipt.copyText,
    receipt.heyDraft.subject,
    receipt.heyDraft.body,
    receipt.observed.provenance.title,
    receipt.observed.highIntentProvenance.title,
    receipt.modeled.provenance.title,
    receipt.calculated.provenance.title,
    receipt.modeled.matchNote,
    receipt.modeled.formula,
    receipt.calculated.formula,
    receipt.zeroActivityNote ?? "",
  ].join("\n");
}

#!/usr/bin/env node
/**
 * Build an ops import bundle from a private source directory.
 *
 * Usage: node scripts/build-ops-rebuild-bundle.mjs <sourceDir> <outFile>
 *
 * NEVER commit the output when it contains real names/emails/phones.
 * Prints a per-key count summary to stdout.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
function die(message) {
  console.error(message);
  process.exit(1);
}

const sourceDir = process.argv[2];
const outFile = process.argv[3];
if (!sourceDir || !outFile) {
  die("Usage: node scripts/build-ops-rebuild-bundle.mjs <sourceDir> <outFile>");
}

function readJson(name) {
  const path = join(sourceDir, name);
  if (!existsSync(path)) die(`Missing ${path}`);
  return JSON.parse(readFileSync(path, "utf8"));
}

function readQaJson(name) {
  return readJson(join("qa-final4", name));
}

function readQaText(name) {
  return readFileSync(join(sourceDir, "qa-final4", name), "utf8");
}

function normalizeCompanyKey(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(
      /\b(llc|inc|incorporated|corp|corporation|co|company|ltd|pllc|pc|of|the)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function similarity(a, b) {
  const left = normalizeCompanyKey(a);
  const right = normalizeCompanyKey(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.9;
  const la = new Set(left.split(" "));
  const rb = new Set(right.split(" "));
  let inter = 0;
  for (const token of la) if (rb.has(token)) inter += 1;
  return inter / Math.max(la.size, rb.size);
}

function extractEmail(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const match = trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : null;
}

function stageFromLabel(label) {
  const value = String(label ?? "").toLowerCase();
  if (value.includes("founding")) return "founding-pitch";
  if (value.includes("active")) return "active-preferred";
  if (value.includes("outreach")) return "outreach-sent";
  if (value.includes("renewal")) return "renewal-due";
  if (value.includes("spotted")) return "spotted";
  return "researched";
}

const gaps = [];

// --- Vendors (65) from repo seed + focus TSV stages + blurbs + phone fixes ---
const { seedVendors } = await import("../src/data/vendors.ts");
const vendors = structuredClone(seedVendors).map((vendor) => ({
  ...vendor,
  studioLicenseChecked: vendor.studioLicenseChecked ?? false,
}));

try {
  const focus = readQaJson("focus.json");
  const rawLines = String(focus.allVendors ?? "").split(/\r?\n/);
  const rows = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    if (!line.trim() || line.startsWith("VENDOR")) continue;
    if (!line.includes("\t")) {
      const name = line.trim();
      let j = i + 1;
      while (j < rawLines.length && !rawLines[j].trim()) j += 1;
      if (j < rawLines.length && rawLines[j].startsWith("\t")) {
        const parts = rawLines[j].replace(/^\t/, "").split("\t");
        const trade = parts[0] ?? "";
        const stageLabel = parts[1] ?? "";
        // Skip license-only continuation rows that lost the trade column.
        if (trade && stageLabel && !/^FL\s/i.test(name) && stageLabel !== "Inspect →") {
          rows.push({ name, stageLabel });
        }
        i = j;
      }
      continue;
    }
    const parts = line.split("\t");
    if (parts[0] && parts[2]) rows.push({ name: parts[0], stageLabel: parts[2] });
  }
  let stageHits = 0;
  for (const row of rows) {
    const vendor = vendors.find(
      (item) =>
        normalizeCompanyKey(item.displayName) === normalizeCompanyKey(row.name) ||
        normalizeCompanyKey(item.name) === normalizeCompanyKey(row.name) ||
        similarity(item.displayName, row.name) >= 0.9,
    );
    if (vendor) {
      vendor.pipelineStage = stageFromLabel(row.stageLabel);
      stageHits += 1;
    }
  }
  if (stageHits < 50) {
    gaps.push(`Only matched ${stageHits} vendor stages from focus TSV`);
  }
} catch (error) {
  gaps.push(`focus.json stages unavailable: ${error.message}`);
}

try {
  const blurbs = readJson("enriched-vendor-blurbs.json");
  for (const row of blurbs) {
    const vendor = vendors.find((item) => item.slug === row.slug);
    if (vendor && row.newDescription) vendor.blurb = row.newDescription;
  }
} catch (error) {
  gaps.push(`blurbs: ${error.message}`);
}

try {
  const phones = readJson("plumbers-and-phones-verified.json");
  for (const row of phones.flaggedPhoneVerifications ?? []) {
    const vendor = vendors.find((item) => item.slug === row.slug);
    if (vendor && row.verifiedPhone) {
      vendor.phone = row.verifiedPhone;
      vendor.phoneHref = `tel:+1${String(row.verifiedPhone).replace(/\D/g, "").replace(/^1/, "")}`;
    }
  }
} catch (error) {
  gaps.push(`phones: ${error.message}`);
}

// --- Decision makers (65) from founding-18 + remaining-47 ---
function normalizeDmRow(raw) {
  const companyName = String(raw.company_name ?? raw.companyName ?? "").trim();
  const studioDisplayName = String(
    raw.studio_display_name ?? raw.studioDisplayName ?? companyName,
  ).trim();
  const direct = extractEmail(raw.direct_work_email ?? raw.email);
  const office = extractEmail(raw.generic_or_office_email ?? raw.officeEmail);
  const emailStatus = String(raw.email_status ?? "").toLowerCase();
  let emailType = "none";
  if (emailStatus.includes("direct") && direct) emailType = "direct";
  else if (office || direct) emailType = office && !direct ? "office" : direct ? "direct" : "office";
  const channelRaw = String(raw.recommended_first_channel ?? raw.recommendedChannel ?? "").toLowerCase();
  let recommendedChannel = "email";
  if (channelRaw.includes("sms") || channelRaw.includes("text") || channelRaw.includes("quo")) {
    recommendedChannel = "sms";
  } else if (channelRaw.includes("call") || channelRaw.includes("phone")) {
    recommendedChannel = "call";
  }
  return {
    companyName,
    studioDisplayName,
    contactName: raw.decision_maker_name ?? raw.contactName ?? null,
    contactRole: raw.decision_maker_role ?? raw.contactRole ?? null,
    decisionMakerStatus: String(raw.decision_maker_status ?? "")
      .toLowerCase()
      .includes("verif")
      ? "verified"
      : "generic",
    email: direct ?? office,
    emailType,
    officeEmail: office,
    phone: raw.direct_or_mobile_phone ?? raw.phone ?? null,
    officePhone: raw.main_office_phone ?? raw.officePhone ?? null,
    recommendedChannel,
    personalizationHook: raw.personalization_hook ?? raw.personalizationHook ?? null,
    sourceUrls: Array.isArray(raw.source_urls) ? raw.source_urls : [],
    gaps: raw.gaps ?? null,
  };
}

const founding = readJson("founding-18-decision-makers-2026-12-28.json");
const remaining = readJson("remaining-vendors-decision-makers-2026-12-29.json");
const dmRaw = [
  ...(founding.vendors ?? []),
  ...(remaining.vendors ?? []),
].map(normalizeDmRow);

const usedVendors = new Set();
const dmRecords = [];
const unmatchedDm = [];
for (const record of dmRaw) {
  let best = null;
  let bestScore = 0;
  for (const vendor of vendors) {
    if (usedVendors.has(vendor.id)) continue;
    const score = Math.max(
      similarity(record.studioDisplayName, vendor.displayName),
      similarity(record.companyName, vendor.displayName),
      similarity(record.companyName, vendor.name),
    );
    if (score > bestScore) {
      bestScore = score;
      best = vendor;
    }
  }
  if (best && bestScore >= 0.62) {
    usedVendors.add(best.id);
    dmRecords.push({
      ...record,
      vendorSlug: best.slug,
      updatedAt: new Date().toISOString(),
    });
  } else {
    unmatchedDm.push(record.studioDisplayName || record.companyName);
  }
}
if (unmatchedDm.length) {
  gaps.push(`Unmatched decision makers: ${unmatchedDm.length}`);
}

// --- Decisions (22) + drafts from deliverables ---
const decisions = readQaJson("decisions_start.json");
const drafts = decisions.filter((item) => item.deliverable && typeof item.deliverable === "object");
const heyDrafts = drafts.filter(
  (item) => item.deliverable?.heyDraftId || item.deliverable?.heyDraftUrl,
);
if (drafts.length < 22) {
  gaps.push(
    `Only ${drafts.length} decisions carry deliverable drafts (expected 22 operator-saved drafts; ${heyDrafts.length} with HEY draft ids). Remaining draft bodies were not present as standalone JSON in qa-final4.`,
  );
}

// --- Exceptions: reconstruct open founding-pitch / other queue from decisions + ledger kinds ---
const ledger = readQaJson("ledger.json");
const vendorById = new Map(
  (Array.isArray(vendors) ? vendors : []).map((vendor) => [vendor.id, vendor]),
);
function entityLabelFor(entityId) {
  if (!entityId) return "Unknown";
  const vendor = vendorById.get(entityId);
  if (!vendor) return "Unknown";
  const label = String(vendor.displayName || vendor.name || "").trim();
  return label || "Unknown";
}
const exceptions = [];
for (const decision of decisions) {
  if (!decision.exceptionId) continue;
  const entityId = decision.entityId ?? null;
  exceptions.push({
    id: decision.exceptionId,
    type: decision.exceptionType ?? "founding-pitch",
    status: decision.patrickDecision === "approve" ? "approved" : "rejected",
    entityId,
    entityLabel: entityLabelFor(entityId),
    title: `${decision.exceptionType ?? "exception"} ${entityId ?? ""}`.trim(),
    recommendation: decision.aiRecommendation ?? null,
    reasonCode: null,
    why: decision.reason ?? null,
    evidence: [],
    scoring: {
      mrrAtStake: 0,
      dealKind: "none",
      inactiveEntity: false,
      wrongContact: false,
      parkedUrl: false,
      lowReview: false,
      preferredListing: false,
      hoursToDeadline: null,
      ownerOperated: false,
      liveProfile: true,
      unverified: false,
      anchorsOpen: 0,
      preferredOpen: 0,
      effortMinutes: 20,
    },
    createdAt: decision.timestamp,
    updatedAt: decision.timestamp,
    deliverable: decision.deliverable ?? null,
    agentStatus: decision.agentStatus ?? null,
    agentDispatchedAt: decision.agentDispatchedAt ?? null,
    agentSummary: decision.agentSummary ?? null,
  });
}
if (exceptions.length < ledger.length) {
  gaps.push(
    `Rebuilt ${exceptions.length} exceptions from decisions; ledger has ${ledger.length} rows (kinds only, incomplete exception bodies).`,
  );
}

// --- Weights (7 factors) ---
const weights = {
  revenue: 26,
  trust: 16,
  sla: 16,
  conversion: 12,
  scarcity: 8,
  effort: 4,
  demandRadar: 18,
};

// --- Relationships (6) from end_relationships.txt structure ---
const relationshipsTxt = readQaText("end_relationships.txt");
const contacts = [];
const relLines = relationshipsTxt.split(/\r?\n/);
for (let i = 0; i < relLines.length; i += 1) {
  const line = relLines[i].trim();
  if (!line.includes(" · ")) continue;
  const parts = line.split(" · ").map((part) => part.trim());
  if (parts.length < 3) continue;
  const warmthRaw = parts[parts.length - 1];
  if (!/^(Warm|Active|Cold|Inner Circle)$/i.test(warmthRaw)) continue;
  const org = parts[0];
  const role = parts.slice(1, -1).join(" · ");
  // Name is the nearest prior non-empty line that is not chrome/UI.
  let name = "";
  for (let j = i - 1; j >= 0; j -= 1) {
    const prior = relLines[j].trim();
    if (!prior) continue;
    if (
      /^(OBSERVED|ALL|WARM|HOA|INNER|OVERDUE|Relationships|Log Touch|Draft in HEY|Nudge|Today|\+ Add|⌕|▾|\d+)$/i.test(
        prior,
      )
    ) {
      continue;
    }
    if (prior.includes(" · ")) continue;
    name = prior;
    break;
  }
  if (!name || contacts.some((item) => item.name === name && item.org === org)) {
    continue;
  }
  const note = (relLines[i + 2] ?? "").trim();
  const meta = (relLines[i + 4] ?? "").trim();
  const emailMatch = meta.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = meta.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  const follow = meta.match(/Follow-up\s+(\d{4}-\d{2}-\d{2}|none)/i);
  const lastTouch = meta.match(/Last touch\s+(\d{4}-\d{2}-\d{2}|none)/i);
  contacts.push({
    id: `rel-${contacts.length + 1}`,
    name,
    org,
    role: role.includes("HOA") ? "HOA / CAM" : "Founder / Owner",
    warmth: warmthRaw.includes("Inner")
      ? "Inner Circle"
      : warmthRaw.includes("Active")
        ? "Active"
        : warmthRaw.includes("Cold")
          ? "Cold"
          : "Warm",
    phone: phoneMatch?.[0],
    email: emailMatch?.[0],
    lastTouchDate:
      lastTouch && lastTouch[1] !== "none" ? lastTouch[1] : undefined,
    lastNote: note || "",
    nextFollowUpDate:
      follow && follow[1] !== "none" ? follow[1] : undefined,
    createdAt: "2026-12-29T05:00:00.000Z",
    updatedAt: "2026-12-29T05:00:00.000Z",
  });
}
if (contacts.length !== 6) {
  gaps.push(`Parsed ${contacts.length} relationships (expected 6)`);
}

// --- Launch readiness from end_relationships / end_admin text ---
const launchReadiness = {
  tools: {
    "google-search-console": { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    posthog: { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    resend: { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    quo: { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    treg: { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
  },
  gates: {
    "connect-tools": { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    "verify-phones": { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    "add-plumbing": { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    "enrich-blurbs": { done: true, completedAt: "2026-12-29T05:00:00.000Z", note: null },
    "stripe-smoke": { done: false, completedAt: null, note: "Smoke test still open" },
  },
};

// --- Demand radar ---
const radar = readJson("dataforseo-matrix.json");
const radarCategories = Array.isArray(radar.categories) ? radar.categories.length : 0;
const sweetSpot = Number(radar.totals?.sweet_spot_prospects ?? 0);

const state = {
  vendors,
  applications: [],
  subscribers: [],
  exceptions,
  decisions,
  rules: [],
  metrics: [],
  weights,
  interactions: [],
  ideas: [],
  stripeSubscriptions: [],
  processedStripeEvents: [],
  quoteRequests: {},
  vendorEvents: {},
};

const bundle = {
  version: 1,
  keys: {
    "napleslist-state": state,
    "vendor-decision-makers": {
      records: dmRecords,
      updatedAt: new Date().toISOString(),
    },
    "demand-radar": radar,
    relationships: { contacts, seeded: true },
    "launch-readiness": launchReadiness,
  },
};

writeFileSync(outFile, JSON.stringify(bundle));

const summary = {
  vendors: vendors.length,
  decisionMakers: dmRecords.length,
  decisions: decisions.length,
  drafts: drafts.length,
  heyDrafts: heyDrafts.length,
  weights: Object.keys(weights).length,
  relationships: contacts.length,
  radarCategories,
  sweetSpotProspects: sweetSpot,
  launchReadinessGates: Object.keys(launchReadiness.gates).length,
  launchReadinessTools: Object.keys(launchReadiness.tools).length,
  exceptions: exceptions.length,
  unmatchedDecisionMakers: unmatchedDm.length,
  gaps,
  outFile,
  bytes: Buffer.byteLength(JSON.stringify(bundle)),
};

console.log(JSON.stringify(summary, null, 2));
console.log(
  [
    `vendors=${summary.vendors}`,
    `decisionMakers=${summary.decisionMakers}`,
    `decisions=${summary.decisions}`,
    `drafts=${summary.drafts}`,
    `weights=${summary.weights}`,
    `relationships=${summary.relationships}`,
    `radarCategories=${summary.radarCategories}`,
  ].join(" "),
);

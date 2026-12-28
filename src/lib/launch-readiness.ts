import { categoryToSlug } from "@/lib/category-slug";
import { formatStudioDateTime, todayIso } from "@/lib/studio-dates";
import { PLUMBING_CATEGORY, type ExceptionItem, type Vendor } from "@/lib/types";

export const LAUNCH_READINESS_BLOB_PATH = "ops/launch-readiness.json";
export const PLUMBING_READY_COUNT = 3;
export const THIN_BLURB_MIN_CHARS = 120;

export const LAUNCH_READINESS_TOOL_IDS = [
  "resend",
  "google-search-console",
  "posthog",
  "quo",
  "buffer",
  "treg",
] as const;

export type LaunchReadinessToolId = (typeof LAUNCH_READINESS_TOOL_IDS)[number];

export type LaunchReadinessGateId =
  | "connect-tools"
  | "verify-phones"
  | "add-plumbing"
  | "enrich-blurbs"
  | "stripe-smoke";

export type LaunchReadinessStatus = "OPEN" | "DONE";
export type LaunchReadinessProvenance = "Observed" | "Calculated";

export type LaunchReadinessToolState = {
  id: LaunchReadinessToolId;
  name: string;
  envDetected: boolean;
  manualDone: boolean;
  connected: boolean;
  completedAt: string | null;
  completedAtDisplay: string | null;
};

export type LaunchReadinessItem = {
  id: LaunchReadinessGateId;
  title: string;
  detail: string;
  category: string;
  status: LaunchReadinessStatus;
  provenance: LaunchReadinessProvenance;
  provenanceTitle: string;
  countLabel: string | null;
  names: string[];
  canToggle: boolean;
  completedAt: string | null;
  completedAtDisplay: string | null;
  note: string | null;
  tools?: LaunchReadinessToolState[];
};

export type LaunchReadinessToggleRecord = {
  done: boolean;
  completedAt: string | null;
  note: string | null;
};

export type LaunchReadinessPersistedState = {
  tools: Partial<Record<LaunchReadinessToolId, LaunchReadinessToggleRecord>>;
  gates: Partial<Record<LaunchReadinessGateId, LaunchReadinessToggleRecord>>;
};

export type LaunchReadinessSnapshot = {
  todayIso: string;
  openCount: number;
  pillLabel: string;
  items: LaunchReadinessItem[];
};

export const LAUNCH_READINESS_TOOLS: Array<{
  id: LaunchReadinessToolId;
  name: string;
  envKeys: string[];
  envMode: "any" | "all";
}> = [
  { id: "resend", name: "Resend", envKeys: ["RESEND_API_KEY"], envMode: "any" },
  {
    id: "google-search-console",
    name: "Google Search Console",
    envKeys: [
      "GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL",
      "GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY",
      "GOOGLE_SEARCH_CONSOLE_CREDENTIALS",
      "GSC_CLIENT_EMAIL",
      "GSC_PRIVATE_KEY",
      "SEARCH_CONSOLE_CREDENTIALS",
    ],
    envMode: "any",
  },
  {
    id: "posthog",
    name: "PostHog",
    envKeys: ["NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_API_KEY", "POSTHOG_KEY"],
    envMode: "any",
  },
  {
    id: "quo",
    name: "Quo",
    envKeys: ["QUO_API_KEY", "QUO_API_TOKEN", "QUO_AUTH_TOKEN"],
    envMode: "any",
  },
  {
    id: "buffer",
    name: "Buffer",
    envKeys: ["BUFFER_ACCESS_TOKEN", "BUFFER_API_KEY", "BUFFER_TOKEN"],
    envMode: "any",
  },
  {
    id: "treg",
    name: "Treg",
    envKeys: ["TREG_API_KEY", "TREG_TOKEN", "TREG_ACCESS_TOKEN"],
    envMode: "any",
  },
];

const GATE_META: Record<
  LaunchReadinessGateId,
  { title: string; category: string; provenance: LaunchReadinessProvenance; provenanceTitle: string }
> = {
  "connect-tools": {
    title: "Connect 6 tools",
    category: "Tools",
    provenance: "Observed",
    provenanceTitle: "Observed from server environment variables and persisted Studio toggles.",
  },
  "verify-phones": {
    title: "Verify flagged vendor phone numbers",
    category: "Directory",
    provenance: "Calculated",
    provenanceTitle:
      "Calculated from live vendor phone records and open phone mismatch flags.",
  },
  "add-plumbing": {
    title: "Add dedicated Naples plumbing companies",
    category: "Directory",
    provenance: "Observed",
    provenanceTitle: "Observed from live vendors in the dedicated Plumbing category.",
  },
  "enrich-blurbs": {
    title: "Enrich thin vendor blurbs",
    category: "Directory",
    provenance: "Calculated",
    provenanceTitle: `Calculated from live vendor blurbs below ${THIN_BLURB_MIN_CHARS} characters.`,
  },
  "stripe-smoke": {
    title: "Complete live Stripe checkout smoke test",
    category: "Billing",
    provenance: "Observed",
    provenanceTitle: "Observed from the persisted Studio smoke-test toggle.",
  },
};

const PLACEHOLDER_PHONE =
  /(?:^|\D)(?:555[-.\s]?\d{4}|000[-.\s]?000[-.\s]?0000|123[-.\s]?456[-.\s]?7890)(?:\D|$)/;
const GENERIC_BLURB =
  /^(?:.+ provides .+ for Naples homeowners\.|.+ serves Naples, FL\.)$/i;

export function emptyLaunchReadinessState(): LaunchReadinessPersistedState {
  return { tools: {}, gates: {} };
}

export function isLaunchReadinessToolId(value: string): value is LaunchReadinessToolId {
  return (LAUNCH_READINESS_TOOL_IDS as readonly string[]).includes(value);
}

export function isLaunchReadinessGateId(value: string): value is LaunchReadinessGateId {
  return value in GATE_META;
}

function envValue(
  env: Record<string, string | undefined>,
  key: string,
): string {
  return String(env[key] ?? "").trim();
}

export function detectLaunchReadinessToolEnv(
  toolId: LaunchReadinessToolId,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const tool = LAUNCH_READINESS_TOOLS.find((item) => item.id === toolId);
  if (!tool) return false;
  if (tool.id === "google-search-console") {
    const paired =
      (envValue(env, "GOOGLE_SEARCH_CONSOLE_CLIENT_EMAIL") &&
        envValue(env, "GOOGLE_SEARCH_CONSOLE_PRIVATE_KEY")) ||
      (envValue(env, "GSC_CLIENT_EMAIL") && envValue(env, "GSC_PRIVATE_KEY"));
    if (paired) return true;
  }
  if (tool.envMode === "all") {
    return tool.envKeys.every((key) => Boolean(envValue(env, key)));
  }
  return tool.envKeys.some((key) => Boolean(envValue(env, key)));
}

export function isActiveDirectoryVendor(
  vendor: Pick<Vendor, "billingStatus">,
): boolean {
  return vendor.billingStatus !== "canceled";
}

export function isDedicatedPlumbingVendor(
  vendor: Pick<Vendor, "category" | "billingStatus">,
): boolean {
  if (!isActiveDirectoryVendor(vendor)) return false;
  return categoryToSlug(vendor.category) === categoryToSlug(PLUMBING_CATEGORY);
}

export function dedicatedPlumbingVendors(vendors: Vendor[]): Vendor[] {
  return vendors.filter(isDedicatedPlumbingVendor);
}

export function isThinVendorBlurb(blurb: string | null | undefined): boolean {
  const text = String(blurb ?? "").replace(/\s+/g, " ").trim();
  if (!text) return true;
  if (text.length < THIN_BLURB_MIN_CHARS) return true;
  return GENERIC_BLURB.test(text);
}

export function thinBlurbVendors(vendors: Vendor[]): Vendor[] {
  return vendors.filter(
    (vendor) => isActiveDirectoryVendor(vendor) && isThinVendorBlurb(vendor.blurb),
  );
}

function phoneDigits(value: string | null | undefined): string {
  return String(value ?? "").replace(/\D/g, "");
}

export function isFlaggedVendorPhone(
  vendor: Pick<Vendor, "id" | "phone" | "phoneHref" | "billingStatus">,
  exceptions: Array<Pick<ExceptionItem, "entityId" | "status"> & { reasonCode: string }> = [],
): boolean {
  if (!isActiveDirectoryVendor(vendor)) return false;
  const phone = String(vendor.phone ?? "").trim();
  if (!phone) return true;
  if (/[A-Za-z]/.test(phone)) return true;
  if (PLACEHOLDER_PHONE.test(phone)) return true;
  const digits = phoneDigits(phone);
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (national.length !== 10) return true;
  const hrefDigits = phoneDigits(vendor.phoneHref);
  if (hrefDigits) {
    const hrefNational =
      hrefDigits.length === 11 && hrefDigits.startsWith("1")
        ? hrefDigits.slice(1)
        : hrefDigits;
    if (hrefNational && hrefNational !== national) return true;
  }
  return exceptions.some(
    (exception) =>
      exception.entityId === vendor.id &&
      exception.status === "open" &&
      (exception.reasonCode === "DATA_PHONE_MISMATCH" ||
        exception.reasonCode === "DATA_PHONE_TYPO" ||
        exception.reasonCode === "DATA_WRONG_CONTACT"),
  );
}

export function flaggedPhoneVendors(
  vendors: Vendor[],
  exceptions: ExceptionItem[] = [],
): Vendor[] {
  return vendors.filter((vendor) => isFlaggedVendorPhone(vendor, exceptions));
}

function displayStamp(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return formatStudioDateTime(iso);
}

function toggleRecord(
  record: LaunchReadinessToggleRecord | undefined,
): LaunchReadinessToggleRecord {
  return {
    done: Boolean(record?.done),
    completedAt: record?.completedAt ?? null,
    note: record?.note ?? null,
  };
}

function namesSummary(names: string[], limit = 4): string {
  if (!names.length) return "";
  if (names.length <= limit) return names.join(", ");
  return `${names.slice(0, limit).join(", ")}, +${names.length - limit} more`;
}

export function buildLaunchReadinessSnapshot(input: {
  vendors: Vendor[];
  exceptions?: ExceptionItem[];
  persisted?: LaunchReadinessPersistedState;
  env?: Record<string, string | undefined>;
  today?: string;
}): LaunchReadinessSnapshot {
  const vendors = input.vendors;
  const exceptions = input.exceptions ?? [];
  const persisted = input.persisted ?? emptyLaunchReadinessState();
  const env = input.env ?? process.env;
  const today = input.today ?? todayIso();

  const plumbing = dedicatedPlumbingVendors(vendors);
  const thin = thinBlurbVendors(vendors);
  const flagged = flaggedPhoneVendors(vendors, exceptions);

  const tools: LaunchReadinessToolState[] = LAUNCH_READINESS_TOOLS.map((tool) => {
    const manual = toggleRecord(persisted.tools[tool.id]);
    const envDetected = detectLaunchReadinessToolEnv(tool.id, env);
    const connected = envDetected || manual.done;
    return {
      id: tool.id,
      name: tool.name,
      envDetected,
      manualDone: manual.done,
      connected,
      completedAt: manual.completedAt,
      completedAtDisplay: displayStamp(manual.completedAt),
    };
  });
  const connectedCount = tools.filter((tool) => tool.connected).length;
  const toolsGate = toggleRecord(persisted.gates["connect-tools"]);
  const toolsDone = connectedCount === LAUNCH_READINESS_TOOLS.length || toolsGate.done;
  const stripe = toggleRecord(persisted.gates["stripe-smoke"]);

  const items: LaunchReadinessItem[] = [
    {
      id: "connect-tools",
      ...GATE_META["connect-tools"],
      status: toolsDone ? "DONE" : "OPEN",
      detail: toolsDone
        ? `All 6 tools are connected: ${tools.map((tool) => tool.name).join(", ")}.`
        : `${connectedCount} / 6 tools connected. Remaining: ${tools
            .filter((tool) => !tool.connected)
            .map((tool) => tool.name)
            .join(", ")}.`,
      countLabel: `${connectedCount} / 6 tools connected`,
      names: tools.filter((tool) => !tool.connected).map((tool) => tool.name),
      canToggle: true,
      completedAt: toolsGate.completedAt,
      completedAtDisplay: displayStamp(toolsGate.completedAt),
      note: toolsGate.note,
      tools,
    },
    {
      id: "verify-phones",
      ...GATE_META["verify-phones"],
      status: flagged.length === 0 ? "DONE" : "OPEN",
      detail:
        flagged.length === 0
          ? "Every active vendor phone is present, well formed, and unflagged."
          : `${flagged.length} active vendor phone${flagged.length === 1 ? "" : "s"} need verification: ${namesSummary(
              flagged.map((vendor) => vendor.displayName),
            )}.`,
      countLabel:
        flagged.length === 0
          ? "0 flagged phones"
          : `${flagged.length} flagged phone${flagged.length === 1 ? "" : "s"}`,
      names: flagged.map((vendor) => vendor.displayName),
      canToggle: false,
      completedAt: null,
      completedAtDisplay: null,
      note: null,
    },
    {
      id: "add-plumbing",
      ...GATE_META["add-plumbing"],
      status: plumbing.length >= PLUMBING_READY_COUNT ? "DONE" : "OPEN",
      detail:
        plumbing.length >= PLUMBING_READY_COUNT
          ? `${plumbing.length} dedicated Naples plumbing companies are live.`
          : "Close the high-intent homeowner category gap before launch.",
      countLabel: `${plumbing.length} / ${PLUMBING_READY_COUNT} active plumbing pros`,
      names: plumbing.map((vendor) => vendor.displayName),
      canToggle: false,
      completedAt: null,
      completedAtDisplay: null,
      note: null,
    },
    {
      id: "enrich-blurbs",
      ...GATE_META["enrich-blurbs"],
      status: thin.length === 0 ? "DONE" : "OPEN",
      detail:
        thin.length === 0
          ? "Every active vendor blurb meets the editorial length threshold."
          : `${thin.length} active vendor${thin.length === 1 ? "" : "s"} below threshold.`,
      countLabel:
        thin.length === 0
          ? "0 active vendors below threshold"
          : `${thin.length} active vendors below threshold`,
      names: thin.map((vendor) => vendor.displayName),
      canToggle: false,
      completedAt: null,
      completedAtDisplay: null,
      note: null,
    },
    {
      id: "stripe-smoke",
      ...GATE_META["stripe-smoke"],
      status: stripe.done ? "DONE" : "OPEN",
      detail: stripe.done
        ? `Live checkout smoke test marked done${
            stripe.completedAt ? ` on ${displayStamp(stripe.completedAt)}` : ""
          }.`
        : "Run a live checkout before the first founding invoice.",
      countLabel: stripe.done ? "Smoke test complete" : "Smoke test still open",
      names: [],
      canToggle: true,
      completedAt: stripe.completedAt,
      completedAtDisplay: displayStamp(stripe.completedAt),
      note: stripe.note,
    },
  ];

  const openCount = launchReadinessOpenCount(items);
  return {
    todayIso: today,
    openCount,
    pillLabel: launchReadinessPillLabel(items),
    items,
  };
}

export function applyLaunchReadinessToggle(
  state: LaunchReadinessPersistedState,
  input: {
    action: "mark-done" | "reopen";
    gateId: LaunchReadinessGateId;
    toolId?: LaunchReadinessToolId;
    note?: string | null;
    now?: string;
  },
): LaunchReadinessPersistedState {
  const next: LaunchReadinessPersistedState = {
    tools: { ...state.tools },
    gates: { ...state.gates },
  };
  const done = input.action === "mark-done";
  const record: LaunchReadinessToggleRecord = {
    done,
    completedAt: done ? (input.now ?? new Date().toISOString()) : null,
    note: done ? (input.note?.trim() || null) : null,
  };
  if (input.toolId) {
    next.tools[input.toolId] = record;
    return next;
  }
  next.gates[input.gateId] = record;
  return next;
}

export function parseLaunchReadinessState(raw: unknown): LaunchReadinessPersistedState {
  const empty = emptyLaunchReadinessState();
  if (!raw || typeof raw !== "object") return empty;
  const value = raw as Partial<LaunchReadinessPersistedState>;
  const tools: LaunchReadinessPersistedState["tools"] = {};
  const gates: LaunchReadinessPersistedState["gates"] = {};
  if (value.tools && typeof value.tools === "object") {
    for (const id of LAUNCH_READINESS_TOOL_IDS) {
      const record = value.tools[id];
      if (!record || typeof record !== "object") continue;
      tools[id] = toggleRecord(record);
    }
  }
  if (value.gates && typeof value.gates === "object") {
    for (const id of Object.keys(GATE_META) as LaunchReadinessGateId[]) {
      const record = value.gates[id];
      if (!record || typeof record !== "object") continue;
      gates[id] = toggleRecord(record);
    }
  }
  return { tools, gates };
}

export function launchReadinessOpenCount(
  items: Array<Pick<LaunchReadinessItem, "status">>,
): number {
  return items.filter((item) => item.status === "OPEN").length;
}

export function launchReadinessPillLabel(
  items: Array<Pick<LaunchReadinessItem, "status">>,
): string {
  const open = launchReadinessOpenCount(items);
  return open === 0 ? "Launch Readiness · All clear" : `Launch Readiness · ${open} open`;
}

export function launchReadinessVisibleCopy(snapshot: LaunchReadinessSnapshot): string {
  return [
    snapshot.pillLabel,
    "Launch Readiness (Gap List)",
    ...snapshot.items.flatMap((item) => [
      item.title,
      item.detail,
      item.category,
      item.status,
      item.provenance,
      item.countLabel ?? "",
      ...(item.tools ?? []).flatMap((tool) => [tool.name, tool.connected ? "connected" : "open"]),
    ]),
  ].join(" ");
}

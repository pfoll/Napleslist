import type { ExceptionItem, ExceptionType, PriorityBreakdown } from "@/lib/types";

export type QueueActionGroupId =
  | "founding-pitch"
  | "directory-trust"
  | "editorial"
  | "operations";

export type QueueActionGroup = {
  id: QueueActionGroupId;
  label: string;
};

export const QUEUE_ACTION_GROUPS: QueueActionGroup[] = [
  { id: "founding-pitch", label: "Draft Founding Pitch" },
  { id: "directory-trust", label: "Directory Trust & Verification" },
  { id: "editorial", label: "Editorial & Newsletter" },
  { id: "operations", label: "Operations & Follow-Up" },
];

const FOUNDING_PITCH_CODES = new Set([
  "REV_ANCHOR_READY",
  "REV_FOUNDING_BATCH",
  "DEMAND_RADAR_PROSPECT",
]);

const DIRECTORY_TRUST_CODES = new Set([
  "TRUST_INACTIVE_ENTITY",
  "TRUST_LOW_RATING",
  "DATA_DOMAIN_PARKED",
  "DATA_WRONG_CONTACT",
  "DATA_PHONE_TYPO",
  "DATA_PHONE_MISMATCH",
  "DATA_POSSIBLE_DUPE",
]);

const EDITORIAL_CODES = new Set(["SLA_NEWSLETTER_LOCK"]);

export type RankedQueueItem = {
  exception: ExceptionItem;
  priority: PriorityBreakdown;
};

export type GroupedQueueSection = QueueActionGroup & {
  items: RankedQueueItem[];
  topScore: number;
};

export function queueActionGroupFor(item: {
  type: ExceptionType;
  reasonCode: string;
}): QueueActionGroupId {
  const code = String(item.reasonCode ?? "").trim().toUpperCase();

  if (
    item.type === "founding-pitch" ||
    FOUNDING_PITCH_CODES.has(code) ||
    code.includes("FOUNDING") ||
    code.includes("PITCH")
  ) {
    return "founding-pitch";
  }

  if (
    item.type === "data-license" ||
    item.type === "reputation" ||
    DIRECTORY_TRUST_CODES.has(code) ||
    code.startsWith("TRUST_") ||
    code.startsWith("DATA_")
  ) {
    return "directory-trust";
  }

  if (
    item.type === "editorial" ||
    EDITORIAL_CODES.has(code) ||
    code.includes("NEWSLETTER") ||
    code.includes("EDITORIAL")
  ) {
    return "editorial";
  }

  return "operations";
}

export function matchesQueueQuery(item: RankedQueueItem, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const { exception, priority } = item;
  const haystack = [
    exception.entityLabel,
    exception.title,
    exception.why,
    exception.reasonCode,
    exception.type,
    exception.impact,
    priority.bucket,
    queueActionGroupFor(exception),
    QUEUE_ACTION_GROUPS.find((group) => group.id === queueActionGroupFor(exception))?.label ?? "",
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

function compareRanked(a: RankedQueueItem, b: RankedQueueItem): number {
  return (
    b.priority.score - a.priority.score ||
    String(a.exception.title ?? "").localeCompare(String(b.exception.title ?? ""))
  );
}

export function groupPriorityQueue(
  ranked: RankedQueueItem[],
  query = "",
): GroupedQueueSection[] {
  const seen = new Set<string>();
  const buckets = new Map<QueueActionGroupId, RankedQueueItem[]>();
  for (const group of QUEUE_ACTION_GROUPS) buckets.set(group.id, []);

  for (const item of ranked) {
    if (seen.has(item.exception.id)) continue;
    if (!matchesQueueQuery(item, query)) continue;
    seen.add(item.exception.id);
    const groupId = queueActionGroupFor(item.exception);
    buckets.get(groupId)?.push(item);
  }

  return QUEUE_ACTION_GROUPS.map((group) => {
    const items = [...(buckets.get(group.id) ?? [])].sort(compareRanked);
    return {
      ...group,
      items,
      topScore: items[0]?.priority.score ?? Number.NEGATIVE_INFINITY,
    };
  })
    .filter((group) => group.items.length > 0)
    .sort(
      (a, b) =>
        b.topScore - a.topScore ||
        QUEUE_ACTION_GROUPS.findIndex((group) => group.id === a.id) -
          QUEUE_ACTION_GROUPS.findIndex((group) => group.id === b.id),
    );
}

export function flattenGroupedQueue(groups: GroupedQueueSection[]): RankedQueueItem[] {
  return groups.flatMap((group) => group.items);
}

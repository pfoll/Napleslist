import type { EnrichedDemandRadarCategory } from "@/lib/demand-radar";
import { isReadyForReviewItem } from "@/lib/queue-review";
import type { ExceptionItem, Vendor } from "@/lib/types";
import {
  STUDIO_TOOL_SUITE_IDS,
  STUDIO_TOOL_DISPLAY_NAMES,
  type StudioToolCard,
  type StudioToolId,
} from "@/lib/studio-tool-suite";

export type CommandPaletteItem = {
  id: string;
  label: string;
  group: "Routes" | "Drafts" | "Vendors" | "Categories" | "Tools" | "Actions";
  href: string;
  keywords: string[];
};

export type CommandPaletteInput = {
  exceptions?: ExceptionItem[];
  vendors?: Vendor[];
  categories?: EnrichedDemandRadarCategory[];
  tools?: StudioToolCard[];
};

const STUDIO_ROUTES: CommandPaletteItem[] = [
  {
    id: "route-today",
    label: "Today",
    group: "Routes",
    href: "/admin",
    keywords: ["today", "home", "agenda", "follow-up"],
  },
  {
    id: "route-focus",
    label: "Focus tools",
    group: "Routes",
    href: "/admin?view=focus",
    keywords: ["focus", "command center", "priority"],
  },
  {
    id: "route-vendors",
    label: "Vendors",
    group: "Routes",
    href: "/admin/vendors",
    keywords: ["vendors", "pipeline", "paid"],
  },
  {
    id: "route-demand-radar",
    label: "Demand Radar",
    group: "Routes",
    href: "/admin/demand-radar",
    keywords: ["demand", "radar", "categories", "cpc"],
  },
  {
    id: "route-relationships",
    label: "Relationships",
    group: "Routes",
    href: "/admin/relationships",
    keywords: ["relationships", "contacts", "follow-up"],
  },
  {
    id: "route-launch-readiness",
    label: "Launch Readiness",
    group: "Routes",
    href: "/admin?panel=launch-readiness",
    keywords: ["launch", "readiness", "gap", "checklist"],
  },
  {
    id: "route-review-drafts",
    label: "Review founding drafts",
    group: "Routes",
    href: "/admin?view=review",
    keywords: ["review", "drafts", "founding"],
  },
];

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function buildCommandPaletteItems(input: CommandPaletteInput = {}): CommandPaletteItem[] {
  const items: CommandPaletteItem[] = [...STUDIO_ROUTES];

  for (const exception of input.exceptions ?? []) {
    if (!isReadyForReviewItem(exception) && exception.status !== "open") continue;
    const label = exception.entityLabel || exception.title || exception.id;
    items.push({
      id: `draft-${exception.id}`,
      label,
      group: "Drafts",
      href: `/admin?view=review&draft=${encodeURIComponent(exception.id)}`,
      keywords: [
        label,
        exception.title ?? "",
        exception.type,
        exception.reasonCode ?? "",
        "draft",
        "review",
      ],
    });
  }

  for (const vendor of input.vendors ?? []) {
    const vendorHref = `/admin/vendors?vendor=${encodeURIComponent(vendor.id)}`;
    items.push({
      id: `vendor-${vendor.id}`,
      label: vendor.displayName,
      group: "Vendors",
      href: vendorHref,
      keywords: [
        vendor.displayName,
        vendor.name,
        vendor.category,
        vendor.pipelineStage,
        vendor.listingTier,
        "vendor",
      ],
    });
    items.push({
      id: `action-log-${vendor.id}`,
      label: `Log touch · ${vendor.displayName}`,
      group: "Actions",
      href: `${vendorHref}&action=log-touch`,
      keywords: [vendor.displayName, "log", "touch", "interaction"],
    });
    items.push({
      id: `action-snooze-${vendor.id}`,
      label: `Snooze follow-up · ${vendor.displayName}`,
      group: "Actions",
      href: `/admin?snooze=${encodeURIComponent(vendor.id)}`,
      keywords: [vendor.displayName, "snooze", "follow-up"],
    });
    items.push({
      id: `action-draft-${vendor.id}`,
      label: `Open draft · ${vendor.displayName}`,
      group: "Actions",
      href: `${vendorHref}&tab=drafts`,
      keywords: [vendor.displayName, "draft", "outreach"],
    });
    items.push({
      id: `action-stripe-${vendor.id}`,
      label: `Copy Stripe link · ${vendor.displayName}`,
      group: "Actions",
      href: `${vendorHref}&tab=embed&stripe=1`,
      keywords: [vendor.displayName, "stripe", "checkout", "link"],
    });
  }

  for (const category of input.categories ?? []) {
    items.push({
      id: `category-${category.category}`,
      label: category.category,
      group: "Categories",
      href: `/admin/demand-radar?category=${encodeURIComponent(category.category)}`,
      keywords: [category.category, category.monetizationPlay, "demand", "radar"],
    });
  }

  const tools = input.tools ?? [];
  for (const tool of tools) {
    items.push({
      id: `tool-${tool.id}`,
      label: tool.name,
      group: "Tools",
      href: tool.href,
      keywords: [tool.name, tool.statusLabel, tool.detail, tool.id, "tool"],
    });
  }

  // Guarantee the seven Tool Suite actions exist even without a live snapshot.
  if (tools.length === 0) {
    for (const id of STUDIO_TOOL_SUITE_IDS) {
      const label = STUDIO_TOOL_DISPLAY_NAMES[id as StudioToolId] ?? id;
      items.push({
        id: `tool-${id}`,
        label,
        group: "Tools",
        href: id === "realtor-concierge" ? "/with/demo" : "/admin",
        keywords: [label, id, "tool"],
      });
    }
  }

  return items;
}

export function searchCommandPalette(
  items: CommandPaletteItem[],
  query: string,
  limit = 12,
): CommandPaletteItem[] {
  const q = normalize(query);
  if (!q) return items.slice(0, limit);
  const scored = items
    .map((item) => {
      const haystack = normalize([item.label, item.group, ...item.keywords].join(" "));
      if (!haystack.includes(q)) return null;
      const labelHit = normalize(item.label).startsWith(q) ? 0 : 1;
      return { item, score: labelHit };
    })
    .filter((row): row is { item: CommandPaletteItem; score: number } => Boolean(row))
    .sort((a, b) => a.score - b.score || a.item.label.localeCompare(b.item.label));
  return scored.slice(0, limit).map((row) => row.item);
}

/** Move the active Cmd+K highlight, wrapping at both ends. */
export function moveCommandPaletteIndex(
  current: number,
  delta: number,
  length: number,
): number {
  if (length <= 0) return 0;
  const next = current + delta;
  if (next < 0) return length - 1;
  if (next >= length) return 0;
  return next;
}

export function commandPaletteActiveItem<T>(
  results: T[],
  activeIndex: number,
): T | null {
  if (results.length === 0) return null;
  const index = Math.min(Math.max(activeIndex, 0), results.length - 1);
  return results[index] ?? null;
}

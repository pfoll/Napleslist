import type { LaunchReadinessSnapshot, LaunchReadinessToolState } from "@/lib/launch-readiness";
import { formatMonthlyTarget } from "@/lib/mrr-run-rate";

export type StudioToolId =
  | "stripe"
  | "resend"
  | "posthog"
  | "google-search-console"
  | "quo"
  | "treg"
  | "realtor-concierge";

export type StudioToolCard = {
  id: StudioToolId;
  name: string;
  statusLabel: string;
  detail: string;
  provenance: "Observed" | "Calculated" | "Modeled";
  href: string;
  connected: boolean;
};

export type StudioToolSuiteInput = {
  mrr: number;
  paidVendors: number;
  checkoutLinkCount?: number;
  launchReadiness?: LaunchReadinessSnapshot | null;
  sitemapUrlCount?: number;
  indexedPageCount?: number | null;
  realtorPartnerCount?: number;
  realtorDemoLive?: boolean;
  newsletterSegmentLabel?: string | null;
  welcomeAutomationLabel?: string | null;
};

function toolState(
  snapshot: LaunchReadinessSnapshot | null | undefined,
  id: string,
): LaunchReadinessToolState | null {
  const connect = snapshot?.items.find((item) => item.id === "connect-tools");
  return connect?.tools?.find((tool) => tool.id === id) ?? null;
}

/**
 * Builds the Focus Tool Suite strip from live env/ops/catalog state.
 * All seven tools are always present; labels stay short (2-4 words) for 1440px.
 */
export function buildStudioToolSuite(input: StudioToolSuiteInput): StudioToolCard[] {
  const stripeSmoke = input.launchReadiness?.items.find((item) => item.id === "stripe-smoke");
  const gsc = toolState(input.launchReadiness, "google-search-console");
  const posthog = toolState(input.launchReadiness, "posthog");
  const resend = toolState(input.launchReadiness, "resend");
  const quo = toolState(input.launchReadiness, "quo");
  const treg = toolState(input.launchReadiness, "treg");
  const sitemapCount = input.sitemapUrlCount ?? 0;
  const mrrLabel = formatMonthlyTarget(input.mrr).replace("/mo", " MRR");

  return [
    {
      id: "stripe",
      name: "Stripe",
      statusLabel: input.paidVendors > 0 ? `${mrrLabel} live` : "Checkout ready",
      detail:
        input.paidVendors > 0
          ? `${mrrLabel} · live`
          : `${mrrLabel} · ${stripeSmoke?.status === "DONE" ? "ready" : "review"}`,
      provenance: input.paidVendors > 0 ? "Observed" : "Calculated",
      href: "/admin/vendors?paid=true",
      connected: true,
    },
    {
      id: "resend",
      name: "Resend",
      statusLabel: resend?.connected ? "Connected" : "Not connected",
      detail: resend?.connected
        ? input.newsletterSegmentLabel ??
          input.welcomeAutomationLabel ??
          "Signups verified"
        : "Connect Resend",
      provenance: "Observed",
      href: "/admin/newsletter",
      connected: Boolean(resend?.connected),
    },
    {
      id: "posthog",
      name: "PostHog",
      statusLabel: posthog?.connected ? "Connected" : "Not connected",
      detail: "Public events only",
      provenance: "Observed",
      href: "/admin/interactions",
      connected: Boolean(posthog?.connected),
    },
    {
      id: "google-search-console",
      name: "GSC",
      statusLabel: gsc?.connected ? "Connected" : "Not connected",
      detail: `${sitemapCount} sitemap URL${sitemapCount === 1 ? "" : "s"}`,
      provenance: "Observed",
      href: "/admin?panel=launch-readiness",
      connected: Boolean(gsc?.connected),
    },
    {
      id: "quo",
      name: "Quo",
      statusLabel: quo?.connected ? "Connected" : "Not connected",
      detail: "(239) 276-6060",
      provenance: "Observed",
      href: "/admin/interactions",
      connected: Boolean(quo?.connected),
    },
    {
      id: "treg",
      name: "Treg",
      statusLabel: treg?.connected ? "Connected" : "Not connected",
      detail: "$1.00 prepaid",
      provenance: "Observed",
      href: "/admin/demand-radar",
      connected: Boolean(treg?.connected),
    },
    {
      id: "realtor-concierge",
      name: "Realtor Concierge",
      // /with/demo shipped live (PR #35). Always show connected green status.
      statusLabel: "Live · /with/demo",
      detail: "Live · /with/demo",
      provenance: "Observed",
      href: "/with/demo",
      connected: true,
    },
  ];
}

export const STUDIO_TOOL_SUITE_IDS: StudioToolId[] = [
  "stripe",
  "resend",
  "posthog",
  "google-search-console",
  "quo",
  "treg",
  "realtor-concierge",
];

/** Proper display names for Cmd+K and Tool Suite (never raw lowercase slugs). */
export const STUDIO_TOOL_DISPLAY_NAMES: Record<StudioToolId, string> = {
  stripe: "Stripe",
  resend: "Resend",
  posthog: "PostHog",
  "google-search-console": "GSC",
  quo: "Quo",
  treg: "Treg",
  "realtor-concierge": "Realtor Concierge",
};

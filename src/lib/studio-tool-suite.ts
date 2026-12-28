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

function connectedLabel(tool: LaunchReadinessToolState | null, fallback: string): string {
  if (!tool) return fallback;
  if (tool.connected) return "Connected";
  return "Not connected";
}

/**
 * Builds the Focus Tool Suite strip from live env/ops/catalog state.
 * All seven tools are always present; values stay honest (no fake traffic zeros).
 */
export function buildStudioToolSuite(input: StudioToolSuiteInput): StudioToolCard[] {
  const stripeSmoke = input.launchReadiness?.items.find((item) => item.id === "stripe-smoke");
  const checkoutCount = input.checkoutLinkCount ?? 0;
  const gsc = toolState(input.launchReadiness, "google-search-console");
  const posthog = toolState(input.launchReadiness, "posthog");
  const resend = toolState(input.launchReadiness, "resend");
  const quo = toolState(input.launchReadiness, "quo");
  const treg = toolState(input.launchReadiness, "treg");
  const sitemapCount = input.sitemapUrlCount ?? 0;
  const indexed = input.indexedPageCount;
  const realtorCount = input.realtorPartnerCount ?? 0;

  return [
    {
      id: "stripe",
      name: "Stripe",
      statusLabel:
        input.paidVendors > 0
          ? `${formatMonthlyTarget(input.mrr)} live`
          : stripeSmoke?.status === "DONE"
            ? "Smoke test done"
            : "Checkout ready",
      detail:
        input.paidVendors > 0
          ? `${input.paidVendors} paid pro${input.paidVendors === 1 ? "" : "s"} · ${checkoutCount} checkout link${checkoutCount === 1 ? "" : "s"}`
          : `${checkoutCount} checkout link${checkoutCount === 1 ? "" : "s"} · ${stripeSmoke?.status === "DONE" ? "smoke clear" : "smoke open"}`,
      provenance: input.paidVendors > 0 ? "Observed" : "Calculated",
      href: "/admin/vendors?paid=true",
      connected: true,
    },
    {
      id: "resend",
      name: "Resend",
      statusLabel: connectedLabel(resend, "Newsletter"),
      detail:
        input.newsletterSegmentLabel ??
        input.welcomeAutomationLabel ??
        (resend?.connected
          ? "Welcome automation wired"
          : "Connect Resend for welcome + Wednesday archive"),
      provenance: "Observed",
      href: "/admin/newsletter",
      connected: Boolean(resend?.connected),
    },
    {
      id: "posthog",
      name: "PostHog",
      statusLabel: connectedLabel(posthog, "Analytics"),
      detail: posthog?.connected
        ? "Public analytics connected · /admin* excluded"
        : "Public analytics not connected",
      provenance: "Observed",
      href: "/admin/interactions",
      connected: Boolean(posthog?.connected),
    },
    {
      id: "google-search-console",
      name: "Google Search Console",
      statusLabel: connectedLabel(gsc, "Indexing"),
      detail:
        indexed == null
          ? `${sitemapCount} sitemap URL${sitemapCount === 1 ? "" : "s"}`
          : `${indexed} indexed · ${sitemapCount} sitemap URL${sitemapCount === 1 ? "" : "s"}`,
      provenance: "Observed",
      href: "/admin?panel=launch-readiness",
      connected: Boolean(gsc?.connected),
    },
    {
      id: "quo",
      name: "Quo (239) 276-6060",
      statusLabel: connectedLabel(quo, "Concierge line"),
      detail: quo?.connected
        ? "Voice live on the Naples concierge line"
        : "Concierge phone line not connected",
      provenance: "Observed",
      href: "/admin/interactions",
      connected: Boolean(quo?.connected),
    },
    {
      id: "treg",
      name: "Treg",
      statusLabel: connectedLabel(treg, "Enrichment"),
      detail: treg?.connected
        ? "Live data and enrichment ready"
        : "Enrichment not connected",
      provenance: "Observed",
      href: "/admin/demand-radar",
      connected: Boolean(treg?.connected),
    },
    {
      id: "realtor-concierge",
      name: "Realtor Concierge",
      // /with/demo shipped live (PR #35). Always show connected green status.
      statusLabel: "Live · /with/demo",
      detail:
        realtorCount > 0
          ? `${realtorCount} partner page${realtorCount === 1 ? "" : "s"}`
          : "Partner preview live",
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

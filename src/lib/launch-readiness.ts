export type LaunchReadinessItem = {
  id: string;
  title: string;
  detail: string;
  category: string;
  status: "open";
};

export const LAUNCH_READINESS_ITEMS: LaunchReadinessItem[] = [
  {
    id: "connect-tools",
    title: "Connect 6 tools",
    detail: "Resend, Google Search Console, PostHog, Quo, Buffer, Treg",
    category: "Tools",
    status: "open",
  },
  {
    id: "verify-phones",
    title: "Verify 3 flagged vendor phone numbers",
    detail: "Conditioned Air, Mr. Handyman, JackRabbit",
    category: "Directory",
    status: "open",
  },
  {
    id: "add-plumbing",
    title: "Add dedicated Naples plumbing companies",
    detail: "Close the high-intent homeowner category gap before launch.",
    category: "Directory",
    status: "open",
  },
  {
    id: "enrich-blurbs",
    title: "Enrich 13 thin vendor blurbs",
    detail: "Live directory profiles still need fuller editorial notes.",
    category: "Directory",
    status: "open",
  },
  {
    id: "stripe-smoke",
    title: "Complete live Stripe checkout smoke test",
    detail: "Run a live checkout before the first founding invoice.",
    category: "Billing",
    status: "open",
  },
];

export function launchReadinessOpenCount(
  items: LaunchReadinessItem[] = LAUNCH_READINESS_ITEMS,
): number {
  return items.filter((item) => item.status === "open").length;
}

export function launchReadinessPillLabel(
  items: LaunchReadinessItem[] = LAUNCH_READINESS_ITEMS,
): string {
  return `Launch Readiness · ${launchReadinessOpenCount(items)} open`;
}

export function launchReadinessVisibleCopy(
  items: LaunchReadinessItem[] = LAUNCH_READINESS_ITEMS,
): string {
  return [
    launchReadinessPillLabel(items),
    "Launch Readiness (Gap List)",
    ...items.flatMap((item) => [item.title, item.detail, item.category, item.status]),
  ].join(" ");
}

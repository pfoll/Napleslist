export const STRIPE_LINK_ENV_KEYS = [
  "NEXT_PUBLIC_STRIPE_LINK_FOUNDING_MONTHLY",
  "NEXT_PUBLIC_STRIPE_LINK_FOUNDING_ANNUAL",
  "NEXT_PUBLIC_STRIPE_LINK_PREFERRED_MONTHLY",
  "NEXT_PUBLIC_STRIPE_LINK_ANCHOR_MONTHLY",
  "NEXT_PUBLIC_STRIPE_LINK_ANCHOR_STANDARD_MONTHLY",
  "NEXT_PUBLIC_STRIPE_LINK_SPONSOR_MONTHLY",
] as const;

export type StripeLinkId =
  | "founding-monthly"
  | "founding-annual"
  | "preferred-monthly"
  | "anchor-monthly"
  | "anchor-standard-monthly"
  | "sponsor-monthly";

export type StripeCheckoutLink = {
  id: StripeLinkId;
  envKey: (typeof STRIPE_LINK_ENV_KEYS)[number];
  label: string;
  priceLabel: string;
  href: string;
  external: boolean;
};

const APPLICATION_FALLBACK = "/for-vendors#apply";

function readPublicLink(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function checkoutHref(url: string | null): { href: string; external: boolean } {
  if (url) return { href: url, external: true };
  return { href: APPLICATION_FALLBACK, external: false };
}

export function stripeCheckoutLinks(): StripeCheckoutLink[] {
  const foundingMonthly = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_FOUNDING_MONTHLY),
  );
  const foundingAnnual = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_FOUNDING_ANNUAL),
  );
  const preferredMonthly = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_PREFERRED_MONTHLY),
  );
  const anchorMonthly = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_ANCHOR_MONTHLY),
  );
  const anchorStandard = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_ANCHOR_STANDARD_MONTHLY),
  );
  const sponsorMonthly = checkoutHref(
    readPublicLink(process.env.NEXT_PUBLIC_STRIPE_LINK_SPONSOR_MONTHLY),
  );

  return [
    {
      id: "founding-monthly",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_FOUNDING_MONTHLY",
      label: "Founding Preferred Vendor",
      priceLabel: "$99/mo",
      ...foundingMonthly,
    },
    {
      id: "founding-annual",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_FOUNDING_ANNUAL",
      label: "Founding Preferred Vendor Annual",
      priceLabel: "$999/yr",
      ...foundingAnnual,
    },
    {
      id: "preferred-monthly",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_PREFERRED_MONTHLY",
      label: "Preferred Vendor",
      priceLabel: "$149/mo",
      ...preferredMonthly,
    },
    {
      id: "anchor-monthly",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_ANCHOR_MONTHLY",
      label: "Founding Exclusive Category Anchor",
      priceLabel: "$349/mo Founding Rate, locked 12 months",
      ...anchorMonthly,
    },
    {
      id: "anchor-standard-monthly",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_ANCHOR_STANDARD_MONTHLY",
      label: "Exclusive Category Anchor",
      priceLabel: "$399/mo",
      ...anchorStandard,
    },
    {
      id: "sponsor-monthly",
      envKey: "NEXT_PUBLIC_STRIPE_LINK_SPONSOR_MONTHLY",
      label: "Newsletter Presenting Sponsor",
      priceLabel: "$750/mo",
      ...sponsorMonthly,
    },
  ];
}

export function stripeLinkById(id: StripeLinkId): StripeCheckoutLink {
  const link = stripeCheckoutLinks().find((item) => item.id === id);
  if (!link) {
    throw new Error(`Unknown Stripe checkout link: ${id}`);
  }
  return link;
}

export function stripeLinksConfiguredCount(): number {
  return stripeCheckoutLinks().filter((item) => item.external).length;
}

export function stripeWebhookConfigured(): boolean {
  return Boolean(process.env.STRIPE_WEBHOOK_SECRET);
}

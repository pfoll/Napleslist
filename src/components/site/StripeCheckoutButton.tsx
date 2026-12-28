"use client";

import { captureStripeCheckoutClick } from "@/lib/posthog-client";
import type { StripeCheckoutLink } from "@/lib/stripe-links";

export function StripeCheckoutButton({
  link,
  children,
  tone = "teal",
}: {
  link: StripeCheckoutLink;
  children: React.ReactNode;
  tone?: "teal" | "gold" | "ghost";
}) {
  const className =
    tone === "gold" ? "btn btn-gold" : tone === "ghost" ? "btn btn-ghost" : "btn btn-teal";

  function onClick() {
    captureStripeCheckoutClick(link.id);
  }

  if (link.external) {
    return (
      <a
        className={className}
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
      >
        {children}
      </a>
    );
  }

  return (
    <a className={className} href={link.href} onClick={onClick}>
      {children}
    </a>
  );
}

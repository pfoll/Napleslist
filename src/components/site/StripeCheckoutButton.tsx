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

  if (link.external) {
    return (
      <a
        className={className}
        href={link.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    );
  }

  return (
    <a className={className} href={link.href}>
      {children}
    </a>
  );
}

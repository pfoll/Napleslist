import Image from "next/image";

type BadgeVariant = "light" | "dark" | "pill";
type BadgeKind = "preferred" | "founding";

type PreferredVendorBadgeProps = {
  variant?: BadgeVariant;
  kind?: BadgeKind;
  className?: string;
  title?: string;
  label?: string;
};

const BADGE_SRC = {
  preferred: {
    light: "/badges/naples-list-preferred-vendor-2027-light.svg",
    dark: "/badges/naples-list-preferred-vendor-2027-dark.svg",
  },
  founding: {
    light: "/badges/naples-list-founding-vendor-2027-light.svg",
    dark: "/badges/naples-list-founding-vendor-2027-dark.svg",
  },
} as const;

const BADGE_ALT = {
  preferred: "Naples List Preferred Vendor 2027",
  founding: "Naples List Founding Vendor 2027",
} as const;

function LaurelStarIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path
        d="M9.2 22.4c-2.6-2.4-3.8-5.6-3.4-9.1.3-2.4 1.5-4.5 3.3-6"
        fill="none"
        stroke="#0E5664"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M22.8 22.4c2.6-2.4 3.8-5.6 3.4-9.1-.3-2.4-1.5-4.5-3.3-6"
        fill="none"
        stroke="#0E5664"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <ellipse cx="8.2" cy="16.8" rx="2.1" ry="1.1" fill="#0E5664" transform="rotate(-38 8.2 16.8)" />
      <ellipse cx="7.6" cy="13.2" rx="2.1" ry="1.1" fill="#0E5664" transform="rotate(-52 7.6 13.2)" />
      <ellipse cx="8.8" cy="10.2" rx="2" ry="1" fill="#0E5664" transform="rotate(-68 8.8 10.2)" />
      <ellipse cx="23.8" cy="16.8" rx="2.1" ry="1.1" fill="#0E5664" transform="rotate(38 23.8 16.8)" />
      <ellipse cx="24.4" cy="13.2" rx="2.1" ry="1.1" fill="#0E5664" transform="rotate(52 24.4 13.2)" />
      <ellipse cx="23.2" cy="10.2" rx="2" ry="1" fill="#0E5664" transform="rotate(68 23.2 10.2)" />
      <path
        d="M16 6.2l1.15 2.35 2.6.28-1.95 1.78.55 2.55L16 12.05l-2.35 1.11.55-2.55-1.95-1.78 2.6-.28z"
        fill="#FF6B6B"
      />
    </svg>
  );
}

export function PreferredVendorBadge({
  variant = "light",
  kind = "preferred",
  className = "",
  title,
  label,
}: PreferredVendorBadgeProps) {
  const resolvedLabel =
    label ?? (kind === "founding" ? "Founding Vendor" : "Preferred Vendor");
  const resolvedTitle = title ?? BADGE_ALT[kind];

  if (variant === "pill") {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full border border-[#C5A059] bg-[#FBF9F5] px-3 py-1 text-[13px] font-semibold tracking-[0.04em] text-[#0E5664] ${className}`}
      >
        <LaurelStarIcon />
        {resolvedLabel}
      </span>
    );
  }

  const src = BADGE_SRC[kind][variant];

  return (
    <span className={`relative inline-flex ${className}`}>
      <Image
        src={src}
        alt={resolvedTitle}
        width={512}
        height={512}
        unoptimized
        className="h-full w-full object-contain"
      />
    </span>
  );
}

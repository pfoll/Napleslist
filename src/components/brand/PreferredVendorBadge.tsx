type BadgeVariant = "light" | "dark" | "pill";

type PreferredVendorBadgeProps = {
  variant?: BadgeVariant;
  className?: string;
  title?: string;
};

function polar(angleDeg: number, radius: number) {
  const angle = (angleDeg * Math.PI) / 180;
  return {
    x: 120 + radius * Math.cos(angle),
    y: 120 + radius * Math.sin(angle),
  };
}

function LaurelArc({
  color,
  start,
  end,
  count,
}: {
  color: string;
  start: number;
  end: number;
  count: number;
}) {
  return (
    <g fill={color}>
      {Array.from({ length: count }, (_, index) => {
        const t = count === 1 ? 0 : index / (count - 1);
        const angle = start + (end - start) * t;
        const { x, y } = polar(angle, 86);
        return (
          <ellipse
            key={`${start}-${index}`}
            cx={x}
            cy={y}
            rx="11"
            ry="4.6"
            transform={`rotate(${angle + 90} ${x} ${y})`}
          />
        );
      })}
    </g>
  );
}

export function PreferredVendorBadge({
  variant = "light",
  className = "",
  title = "Naples List Preferred Vendor 2026",
}: PreferredVendorBadgeProps) {
  if (variant === "pill") {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full border border-[#C5A059] bg-[#FBF8F1] px-3 py-1 text-sm font-semibold text-[#0E5664] ${className}`}
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="none" stroke="#C5A059" />
          <path d="M16 7.5l1.3 2.6 2.9.3-2.2 2 .6 2.8L16 14.8l-2.6 1.4.6-2.8-2.2-2 2.9-.3z" fill="#C5A059" />
        </svg>
        Preferred Vendor
      </span>
    );
  }

  const dark = variant === "dark";
  const ink = dark ? "#F4E7C8" : "#0E5664";
  const gold = "#C5A059";
  const palm = dark ? "#F4E7C8" : "#FF6B6B";
  const leaf = dark ? "#D4BC7A" : "#0E5664";
  const fill = dark ? "#0B3A44" : "#FBF8F1";

  return (
    <svg viewBox="0 0 240 240" className={className} role="img" aria-label={title}>
      <title>{title}</title>
      <circle cx="120" cy="120" r="118" fill={fill} />
      <circle cx="120" cy="120" r="112" fill="none" stroke={gold} strokeWidth="4" />
      <circle cx="120" cy="120" r="103" fill="none" stroke={gold} strokeWidth="1.4" />
      <LaurelArc color={leaf} start={128} end={232} count={9} />
      <LaurelArc color={leaf} start={308} end={412} count={9} />
      <path
        d="M92 196c14 9 22 12 28 12s14-3 28-12"
        fill="none"
        stroke={leaf}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g fill={palm} transform="translate(0 -6) scale(0.92) translate(10 8)">
        <path d="M112 52c-7-12-5-22 5-29 1 10-1 19-5 29z" />
        <path d="M123 49c8-12 18-16 28-13-8 5-16 10-28 13z" />
        <path d="M105 51c-12-5-22-3-29 5 10 0 19 1 29-5z" />
        <path d="M117 54c1 13 0 24-2 38h-7c2-14 3-25 9-38z" />
        <path d="M140 60c-5-8-3-16 5-21 0 7-1 14-5 21z" />
        <path d="M147 58c7-8 15-11 22-9-7 4-13 8-22 9z" />
        <path d="M134 60c-9-4-17-2-22 4 8 0 15 1 22-4z" />
        <path d="M143 62c1 11 0 21-2 33h-5c1-12 2-22 7-33z" />
      </g>
      <text x="120" y="108" textAnchor="middle" fill={ink} fontFamily="Georgia, serif" fontSize="11" letterSpacing="2">
        NAPLES LIST
      </text>
      <text x="120" y="132" textAnchor="middle" fill={ink} fontFamily="Georgia, serif" fontSize="16" fontWeight="700">
        PREFERRED
      </text>
      <text x="120" y="151" textAnchor="middle" fill={ink} fontFamily="Georgia, serif" fontSize="16" fontWeight="700">
        VENDOR
      </text>
      <text x="120" y="172" textAnchor="middle" fill={ink} fontFamily="Georgia, serif" fontSize="8.5" letterSpacing="0.8">
        EST. NAPLES, FL · 2026
      </text>
    </svg>
  );
}

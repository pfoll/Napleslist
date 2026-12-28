import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  variant?: "light" | "dark";
  layout?: "navbar" | "stacked";
  className?: string;
  href?: string;
};

const LOGO_SRC = {
  navbar: {
    light: "/brand/naples-list-navbar-light.svg",
    dark: "/brand/naples-list-navbar-dark.svg",
  },
  stacked: {
    light: "/brand/naples-list-stacked-light.svg",
    dark: "/brand/naples-list-stacked-dark.svg",
  },
} as const;

const LOGO_SIZE = {
  navbar: { width: 751, height: 232 },
  stacked: { width: 558, height: 555 },
} as const;

export function BrandLogo({
  variant = "light",
  layout = "navbar",
  className = "",
  href = "/",
}: BrandLogoProps) {
  const src = LOGO_SRC[layout][variant];
  const size = LOGO_SIZE[layout];
  const fallbackClass =
    layout === "stacked"
      ? "h-24 w-auto"
      : "h-10 w-auto md:h-12";

  const image = (
    <Image
      src={src}
      alt="Naples List"
      width={size.width}
      height={size.height}
      unoptimized
      className={`object-contain ${className || fallbackClass}`}
      priority
    />
  );

  if (!href) return image;
  return (
    <Link href={href} aria-label="Naples List home" className="inline-flex items-center">
      {image}
    </Link>
  );
}

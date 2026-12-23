import Image from "next/image";
import Link from "next/link";

type BrandLogoProps = {
  variant?: "light" | "dark";
  className?: string;
  href?: string;
};

export function BrandLogo({
  variant = "light",
  className = "",
  href = "/",
}: BrandLogoProps) {
  const src =
    variant === "dark"
      ? "/brand/naples-list-logo-dark.png"
      : "/brand/naples-list-logo-light.png";

  const image = (
    <Image
      src={src}
      alt="Naples List"
      width={168}
      height={168}
      className={`h-16 w-16 object-contain ${variant === "light" ? "mix-blend-multiply" : ""} ${className}`}
      priority
    />
  );

  if (!href) return image;
  return (
    <Link href={href} aria-label="Naples List home" className="inline-flex">
      {image}
    </Link>
  );
}

import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/seo";

export const OG_IMAGE_PATH = "/opengraph-image";
export const OG_IMAGE_ALT =
  "Naples List: Vetted Naples Home Services and Wednesday Homeowner Letter";

export function pageSocialMetadata({
  title,
  description,
  path,
  type = "website",
  publishedTime,
  canonical,
  robots,
}: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedTime?: string;
  canonical?: string | null;
  robots?: Metadata["robots"];
}): Metadata {
  const url = canonical === undefined ? absoluteUrl(path) : canonical;
  const image = {
    url: OG_IMAGE_PATH,
    width: 1200,
    height: 630,
    alt: OG_IMAGE_ALT,
  };

  return {
    title: { absolute: title },
    description,
    ...(robots ? { robots } : {}),
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      title,
      description,
      ...(url ? { url } : {}),
      siteName: "Naples List",
      locale: "en_US",
      type,
      images: [image],
      ...(publishedTime ? { publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
  };
}

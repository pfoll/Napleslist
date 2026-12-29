import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";
import { getCachedPublicVendors } from "@/lib/public-vendors";
import type { Vendor } from "@/lib/types";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const vendors = await getCachedPublicVendors();
  return buildSitemapEntries(vendors as Vendor[]);
}

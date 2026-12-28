import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";
import { listPublicVendors } from "@/lib/store";
import type { Vendor } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const vendors = await listPublicVendors();
  return buildSitemapEntries(vendors as Vendor[]);
}

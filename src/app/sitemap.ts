import type { MetadataRoute } from "next";
import { buildSitemapEntries } from "@/lib/seo";
import { listVendors } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const vendors = await listVendors();
  return buildSitemapEntries(vendors);
}

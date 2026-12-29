import {
  getPublicVendorBySlug,
  listPublicVendors,
} from "@/lib/store";
import type { PublicVendor } from "@/lib/vendor-sanitize";

export const PUBLIC_VENDORS_CACHE_TAG = "public-vendors";
export const PUBLIC_VENDORS_REVALIDATE_SECONDS = 60;

async function withNextDataCache<T>(
  key: string[],
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const { unstable_cache } = await import("next/cache");
    return await unstable_cache(loader, key, {
      revalidate: PUBLIC_VENDORS_REVALIDATE_SECONDS,
      tags: [PUBLIC_VENDORS_CACHE_TAG],
    })();
  } catch {
    // Unit tests and non-Next contexts have no incrementalCache.
    return loader();
  }
}

/**
 * Public directory reads go through Next's data cache so `/` and `/services`
 * do not hit Vercel Blob on every crawl or pageview. Studio mutations should
 * call `revalidatePublicVendors()` after a successful write.
 */
export async function getCachedPublicVendors(): Promise<PublicVendor[]> {
  return withNextDataCache(["napleslist-public-vendors"], () =>
    listPublicVendors(),
  );
}

export async function getCachedPublicVendorBySlug(
  slug: string,
): Promise<PublicVendor | undefined> {
  return withNextDataCache(["napleslist-public-vendor-by-slug", slug], () =>
    getPublicVendorBySlug(slug),
  );
}

export async function revalidatePublicVendors(): Promise<void> {
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag(PUBLIC_VENDORS_CACHE_TAG);
  } catch {
    // Outside a Next.js request context (unit tests), skip quietly.
  }
}

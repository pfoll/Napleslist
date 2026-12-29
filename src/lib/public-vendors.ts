import { seedVendors } from "@/data/vendors";
import { isStorageUnavailableError } from "@/lib/blob-access";
import {
  getPublicVendorBySlug,
  listPublicVendors,
} from "@/lib/store";
import {
  sanitizePublicVendor,
  type PublicVendor,
} from "@/lib/vendor-sanitize";

export const PUBLIC_VENDORS_CACHE_TAG = "public-vendors";
export const PUBLIC_VENDORS_REVALIDATE_SECONDS = 60;

/**
 * In-repo published catalog for public read-only fallback. Never written to
 * Blob, never installed into Studio memory as authoritative ops state.
 */
export function publishedSeedPublicVendors(): PublicVendor[] {
  return seedVendors.map(sanitizePublicVendor);
}

export function publishedSeedPublicVendorBySlug(
  slug: string,
): PublicVendor | undefined {
  const vendor = seedVendors.find((item) => item.slug === slug);
  return vendor ? sanitizePublicVendor(vendor) : undefined;
}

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
  } catch (error) {
    if (isStorageUnavailableError(error)) throw error;
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("incrementalCache missing")) {
      return loader();
    }
    throw error;
  }
}

/**
 * Public directory reads go through Next's data cache so `/` and `/services`
 * do not hit Vercel Blob on every crawl or pageview.
 *
 * The cached loader throws on StorageUnavailableError so a fallback is never
 * stored. Callers catch outside the cache and render the published seed
 * catalog. After Blob recovers, the next fill (within 60s) serves live data.
 */
export async function getCachedPublicVendors(): Promise<PublicVendor[]> {
  try {
    return await withNextDataCache(["napleslist-public-vendors"], () =>
      listPublicVendors(),
    );
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      return publishedSeedPublicVendors();
    }
    throw error;
  }
}

export async function getCachedPublicVendorBySlug(
  slug: string,
): Promise<PublicVendor | undefined> {
  try {
    return await withNextDataCache(
      ["napleslist-public-vendor-by-slug", slug],
      () => getPublicVendorBySlug(slug),
    );
  } catch (error) {
    if (isStorageUnavailableError(error)) {
      return publishedSeedPublicVendorBySlug(slug);
    }
    throw error;
  }
}

export async function revalidatePublicVendors(): Promise<void> {
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag(PUBLIC_VENDORS_CACHE_TAG);
  } catch {
    // Outside a Next.js request context (unit tests), skip quietly.
  }
}

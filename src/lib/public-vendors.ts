import { seedVendors } from "@/data/vendors";
import {
  sanitizePublicVendor,
  type PublicVendor,
} from "@/lib/vendor-sanitize";

export const PUBLIC_VENDORS_CACHE_TAG = "public-vendors";
export const PUBLIC_VENDORS_REVALIDATE_SECONDS = 60;

/**
 * In-repo published catalog for public pages. Public routes never call OpsStore;
 * they ISR / unstable_cache this seed only. Studio remains fail-closed against
 * live ops storage.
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
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("incrementalCache missing")) {
      return loader();
    }
    throw error;
  }
}

/**
 * Public directory reads are served from the published seed catalog only —
 * zero OpsStore / Upstash / Blob calls on public pages.
 */
export async function getCachedPublicVendors(): Promise<PublicVendor[]> {
  return withNextDataCache(["napleslist-public-vendors-seed"], () =>
    Promise.resolve(publishedSeedPublicVendors()),
  );
}

export async function getCachedPublicVendorBySlug(
  slug: string,
): Promise<PublicVendor | undefined> {
  return withNextDataCache(
    ["napleslist-public-vendor-by-slug-seed", slug],
    () => Promise.resolve(publishedSeedPublicVendorBySlug(slug)),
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

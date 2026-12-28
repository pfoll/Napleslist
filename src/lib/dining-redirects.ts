export const DINING_DIRECTORY_SLUGS = [
  "eat-drink",
  "eat-and-drink",
  "restaurants",
  "restaurant",
  "dining",
  "eat",
] as const;

export function isDiningDirectorySlug(slug: string): boolean {
  return (DINING_DIRECTORY_SLUGS as readonly string[]).includes(
    slug.trim().toLowerCase(),
  );
}

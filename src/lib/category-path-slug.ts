/**
 * Path-safe category slug used by public URLs and middleware.
 * Kept free of vendor catalog imports so Edge/Node middleware can reuse it.
 */
export function normalizeCategoryPathSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

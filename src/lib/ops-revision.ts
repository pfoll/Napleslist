/**
 * Deterministic content revision for optimistic concurrency on ops JSON.
 * Uses a simple string hash so this module stays safe in client bundles.
 */
export function revisionForOpsText(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 33) ^ text.charCodeAt(i);
  }
  return `rev-${(hash >>> 0).toString(16)}-${text.length}`;
}
import { createHash } from "node:crypto";

/** Stable content revision for optimistic concurrency on ops JSON blobs. */
export function revisionForOpsText(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
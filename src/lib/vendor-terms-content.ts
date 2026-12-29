import { VENDOR_MEMBERSHIP_AGREEMENT_MARKDOWN } from "@/content/vendor-membership-agreement";

export type VendorTermsBlock =
  | { kind: "h2"; text: string }
  | { kind: "h3"; text: string }
  | { kind: "p"; text: string }
  | { kind: "li"; text: string }
  | { kind: "hr" };

function inlineBold(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1");
}

/** Parse the committed agreement markdown into renderable blocks (no draft labels). */
export function parseVendorTermsMarkdown(source: string): VendorTermsBlock[] {
  const blocks: VendorTermsBlock[] = [];
  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim()) continue;
    if (/^---+$/.test(line.trim())) {
      blocks.push({ kind: "hr" });
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push({ kind: "h3", text: inlineBold(line.slice(4).trim()) });
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ kind: "h2", text: inlineBold(line.slice(3).trim()) });
      continue;
    }
    if (line.startsWith("# ")) {
      // Page supplies the H1; skip duplicate title if present.
      continue;
    }
    if (/^[-*]\s+/.test(line.trim())) {
      blocks.push({
        kind: "li",
        text: inlineBold(line.trim().replace(/^[-*]\s+/, "")),
      });
      continue;
    }
    if (/^\d+\.\s+/.test(line.trim())) {
      blocks.push({
        kind: "li",
        text: inlineBold(line.trim()),
      });
      continue;
    }
    blocks.push({ kind: "p", text: inlineBold(line.trim()) });
  }
  return blocks;
}

export function loadVendorTermsBlocks(): VendorTermsBlock[] {
  return parseVendorTermsMarkdown(VENDOR_MEMBERSHIP_AGREEMENT_MARKDOWN);
}

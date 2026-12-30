"use client";

import { captureCheatSheetDownloaded } from "@/lib/posthog-client";

export function CheatSheetDownload({
  source,
  className = "btn btn-teal",
  label = "Download the cheat sheet",
}: {
  source: "cheat-sheet-page" | "guides" | "homepage";
  className?: string;
  label?: string;
}) {
  return (
    <a
      className={className}
      href="/downloads/naples-homeowner-cheat-sheet.pdf"
      download="naples-homeowner-cheat-sheet.pdf"
      onClick={() => captureCheatSheetDownloaded(source)}
    >
      {label}
    </a>
  );
}

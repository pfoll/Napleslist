"use client";

import { useState } from "react";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import type { VendorDecisionMakerRecord } from "@/lib/vendor-decision-makers";

type UploadResponse = {
  records?: VendorDecisionMakerRecord[];
  error?: string;
  matched?: number;
  unmatched?: number;
  written?: number;
  unmatchedNames?: string[];
};

/**
 * Studio Settings upload for private decision-maker enrichment.
 * Writes only to ops/vendor-decision-makers.json (private Blob).
 */
export function DecisionMakerUploadPanel() {
  const { setRecords, refresh } = useDecisionMakers();
  const [uploadText, setUploadText] = useState("");
  const [message, setMessage] = useState("");
  const [unmatchedNames, setUnmatchedNames] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function uploadRecords() {
    setBusy(true);
    setMessage("");
    setUnmatchedNames([]);
    try {
      const payload = JSON.parse(uploadText) as unknown;
      const response = await fetch("/api/vendors/decision-makers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as UploadResponse;
      const matched = data.matched ?? 0;
      const unmatched = data.unmatched ?? 0;
      const written = data.written ?? 0;
      const names = Array.isArray(data.unmatchedNames) ? data.unmatchedNames : [];
      setUnmatchedNames(names);

      if (!response.ok) {
        setMessage(
          data.error
            ? `${data.error} Matched ${matched}, unmatched ${unmatched}, written ${written}.`
            : `Could not save decision makers. Matched ${matched}, unmatched ${unmatched}, written ${written}.`,
        );
        return;
      }

      const next = Array.isArray(data.records) ? data.records : [];
      setRecords(next);
      setUploadText("");
      setMessage(
        `Matched ${matched}, unmatched ${unmatched}, written ${written}.`,
      );
      await refresh();
    } catch {
      setMessage(
        "Paste valid decision-maker JSON ({ records } or { vendors }, camelCase or snake_case).",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-testid="decision-maker-upload-panel">
      <p className="studio-kicker">Upload private decision makers JSON</p>
      <p className="mt-1 text-sm text-[var(--studio-muted)]">
        Paste founding decision-maker JSON. Stored at ops/vendor-decision-makers.json with
        private Blob access. Never committed to GitHub.
      </p>
      <textarea
        value={uploadText}
        onChange={(event) => setUploadText(event.target.value)}
        placeholder='{"vendors":[{"company_name":"...","studio_display_name":"...","email_status":"office",...}]}'
        className="mt-3 min-h-28 w-full rounded-xl border p-3 text-sm"
        style={{
          borderColor: "var(--studio-line)",
          background: "#ffffff",
          color: "var(--studio-ink)",
        }}
        data-testid="decision-maker-upload-textarea"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          className="btn btn-teal"
          type="button"
          disabled={busy || !uploadText.trim()}
          onClick={() => void uploadRecords()}
          data-testid="decision-maker-upload-save"
        >
          {busy ? "Saving…" : "Upload private decision makers JSON"}
        </button>
        {message ? (
          <p
            className="text-sm"
            style={{ color: "var(--studio-gold)" }}
            data-testid="decision-maker-upload-message"
          >
            {message}
          </p>
        ) : null}
      </div>
      {unmatchedNames.length ? (
        <div className="mt-3" data-testid="decision-maker-unmatched">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--studio-muted)]">
            Unmatched names
          </p>
          <ul className="mt-1 space-y-0.5 text-sm text-[var(--studio-ink)]">
            {unmatchedNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

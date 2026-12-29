"use client";

import { useState } from "react";
import { useDecisionMakers } from "@/components/admin/DecisionMakersProvider";
import type { VendorDecisionMakerRecord } from "@/lib/vendor-decision-makers";

/**
 * Studio Settings upload for private decision-maker enrichment.
 * Writes only to ops/vendor-decision-makers.json (private Blob).
 */
export function DecisionMakerUploadPanel() {
  const { setRecords, refresh } = useDecisionMakers();
  const [uploadText, setUploadText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function uploadRecords() {
    setBusy(true);
    setMessage("");
    try {
      const payload = JSON.parse(uploadText) as unknown;
      const response = await fetch("/api/vendors/decision-makers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        records?: VendorDecisionMakerRecord[];
        error?: string;
      };
      if (!response.ok) {
        setMessage(data.error ?? "Could not save decision makers.");
        return;
      }
      const next = Array.isArray(data.records) ? data.records : [];
      setRecords(next);
      setUploadText("");
      setMessage(
        `Saved ${next.length} private decision-maker record${next.length === 1 ? "" : "s"}.`,
      );
      await refresh();
    } catch {
      setMessage("Paste valid decision-maker JSON ({ records } or { vendors }).");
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
        placeholder='{"vendors":[{"companyName":"...","emailType":"office",...}]}'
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
          <p className="text-sm" style={{ color: "var(--studio-gold)" }}>
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}

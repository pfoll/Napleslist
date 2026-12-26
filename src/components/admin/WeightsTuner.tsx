"use client";

import { useState } from "react";
import {
  DEFAULT_WEIGHTS,
  FACTOR_LABELS,
  normalizeWeights,
} from "@/lib/triage-scoring";
import type { ScoringWeights } from "@/lib/types";

export function WeightsTuner({ initialWeights }: { initialWeights: ScoringWeights }) {
  const [weights, setWeights] = useState<ScoringWeights>(initialWeights);
  const [saveMessage, setSaveMessage] = useState("");

  function updateWeight(key: keyof ScoringWeights, value: number) {
    setWeights((current) => normalizeWeights({ ...current, [key]: value }));
  }

  async function saveWeights() {
    const response = await fetch("/api/weights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(weights),
    });
    setSaveMessage(response.ok ? "Weights saved to agent rules." : "Could not save weights.");
  }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {(Object.keys(FACTOR_LABELS) as (keyof ScoringWeights)[]).map((key) => (
        <label key={key} className="text-sm">
          <span className="flex justify-between">
            <span>{FACTOR_LABELS[key]}</span>
            <span className="studio-mono text-[#d4af6a]">{weights[key].toFixed(1)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={60}
            step={1}
            value={weights[key]}
            onChange={(event) => updateWeight(key, Number(event.target.value))}
            className="mt-2 w-full"
          />
        </label>
      ))}
      <div className="flex flex-wrap gap-2 md:col-span-2">
        <button className="btn btn-teal" type="button" onClick={() => void saveWeights()}>
          Save Weights to Agent Rules
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => setWeights({ ...DEFAULT_WEIGHTS })}
        >
          Reset to Defaults
        </button>
        {saveMessage ? <p className="self-center text-sm text-[#d4af6a]">{saveMessage}</p> : null}
      </div>
    </div>
  );
}

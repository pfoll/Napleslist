"use client";

import { FormEvent, useState } from "react";
import type { ExceptionType } from "@/lib/types";

const TYPES: { value: ExceptionType; label: string }[] = [
  { value: "data-license", label: "Data Verification" },
  { value: "founding-pitch", label: "Founding Pitch" },
  { value: "reputation", label: "Reputation Gate" },
  { value: "editorial", label: "Editorial Sign-Off" },
  { value: "renewal", label: "Renewal & Churn" },
];

export function StandingRuleForm() {
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exceptionType: form.get("exceptionType"),
        rule: form.get("rule"),
      }),
    });
    if (!response.ok) {
      setMessage("Could not save that standing rule.");
      return;
    }
    setMessage("Standing rule saved. Grok Bot has the update.");
    formEl.reset();
    window.location.reload();
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="mt-4 grid gap-3 md:grid-cols-[220px_1fr_auto]">
      <select
        name="exceptionType"
        className="min-h-11 rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
      >
        {TYPES.map((type) => (
          <option key={type.value} value={type.value}>
            {type.label}
          </option>
        ))}
      </select>
      <input
        name="rule"
        required
        placeholder="Always hold Preferred eligibility if public rating < 4.0"
        className="min-h-11 rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
      />
      <button className="btn btn-teal" type="submit">
        Save Standing Rule
      </button>
      {message ? <p className="text-sm text-[#d4af6a] md:col-span-3">{message}</p> : null}
    </form>
  );
}

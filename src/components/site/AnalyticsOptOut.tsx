"use client";

import { useEffect, useState } from "react";
import { ANALYTICS_OPT_OUT_KEY } from "@/lib/referral-tracking";
import { setAnalyticsOptOut } from "@/lib/posthog-client";

export function AnalyticsOptOut() {
  const [off, setOff] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setOff(window.localStorage.getItem(ANALYTICS_OPT_OUT_KEY) === "1");
  }, []);

  return (
    <span>
      <button
        type="button"
        className="underline"
        onClick={() => {
          const next = !off;
          setAnalyticsOptOut(next);
          setOff(next);
          setNote(next ? "Analytics is off for this browser." : "Analytics is on for this browser.");
        }}
      >
        Analytics opt-out
      </button>
      {note ? <span className="mt-1 block text-sm">{note}</span> : null}
    </span>
  );
}

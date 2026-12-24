"use client";

import { FormEvent, useMemo, useState } from "react";
import type {
  ConversionSignals,
  Interaction,
  InteractionChannel,
  InteractionDirection,
  InteractionOutcome,
  Vendor,
} from "@/lib/types";

const CHANNELS: InteractionChannel[] = [
  "phone_call",
  "email",
  "sms",
  "in_person",
  "voicemail",
];
const DIRECTIONS: InteractionDirection[] = ["outbound", "inbound"];
const OUTCOMES: InteractionOutcome[] = [
  "interested",
  "booked_followup",
  "closed_won",
  "price_objection",
  "no_answer",
  "not_interested",
];

const CHANNEL_LABELS: Record<InteractionChannel, string> = {
  phone_call: "Phone call",
  email: "Email",
  sms: "SMS",
  in_person: "In person",
  voicemail: "Voicemail",
};

export function InteractionsLedger({
  vendors,
  initialInteractions,
  initialConversion,
}: {
  vendors: Vendor[];
  initialInteractions: Interaction[];
  initialConversion: ConversionSignals;
}) {
  const [interactions, setInteractions] = useState(initialInteractions);
  const [conversion, setConversion] = useState(initialConversion);
  const [message, setMessage] = useState("");
  const [vendorId, setVendorId] = useState(vendors[0]?.id ?? "");

  const selected = useMemo(
    () => vendors.find((vendor) => vendor.id === vendorId) ?? vendors[0],
    [vendorId, vendors],
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorId,
        vendorName: selected?.displayName,
        category: selected?.category,
        channel: form.get("channel"),
        direction: form.get("direction"),
        outcome: form.get("outcome"),
        summary: form.get("summary"),
        lessonLearned: form.get("lessonLearned"),
        nextStepDate: String(form.get("nextStepDate") || "") || null,
      }),
    });
    if (!response.ok) {
      setMessage("Could not log that interaction.");
      return;
    }
    const data = (await response.json()) as {
      interaction: Interaction;
      conversion: ConversionSignals;
    };
    setInteractions((current) => [data.interaction, ...current]);
    setConversion(data.conversion);
    setMessage("Logged. Grok Bot has the touchpoint.");
    formEl.reset();
  }

  return (
    <div className="space-y-6">
      <section className="studio-panel p-5">
        <p className="studio-kicker">Calls & Emails</p>
        <h2 className="mt-2 font-serif text-3xl">Outcomes learning ledger</h2>
        <p className="mt-2 text-sm text-[#8aa0a8]">
          Log every phone call, email, SMS, voicemail, or in-person touchpoint so Naples conversion patterns stay visible.
        </p>
        <form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            Vendor
            <select
              value={vendorId}
              onChange={(event) => setVendorId(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
            >
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.displayName} · {vendor.category}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Channel
            <select name="channel" className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white">
              {CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {CHANNEL_LABELS[channel]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Direction
            <select name="direction" className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white">
              {DIRECTIONS.map((direction) => (
                <option key={direction} value={direction}>
                  {direction}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Outcome
            <select name="outcome" className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white">
              {OUTCOMES.map((outcome) => (
                <option key={outcome} value={outcome}>
                  {outcome.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm md:col-span-2">
            Summary
            <textarea
              name="summary"
              required
              className="mt-2 min-h-20 w-full rounded-xl border border-white/10 bg-[#090d10] p-3 text-white"
            />
          </label>
          <label className="text-sm">
            Lesson learned
            <input
              name="lessonLearned"
              className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
            />
          </label>
          <label className="text-sm">
            Next step date
            <input
              name="nextStepDate"
              type="date"
              className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button className="btn btn-teal" type="submit">
              Log Call/Email Interaction
            </button>
            {message ? <p className="text-sm text-[#d4af6a]">{message}</p> : null}
          </div>
        </form>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="studio-panel p-5">
          <p className="studio-kicker">By channel</p>
          {conversion.byChannel.length === 0 ? (
            <p className="mt-3 text-sm text-[#8aa0a8]">No conversion signals yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {conversion.byChannel.map((bucket) => (
                <li key={bucket.key}>
                  {CHANNEL_LABELS[bucket.key as InteractionChannel] ?? bucket.key} · {bucket.rate}% · {bucket.positive}/{bucket.total}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="studio-panel p-5">
          <p className="studio-kicker">By trade</p>
          {conversion.byCategory.length === 0 ? (
            <p className="mt-3 text-sm text-[#8aa0a8]">No trade signals yet.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {conversion.byCategory.map((bucket) => (
                <li key={bucket.key}>
                  {bucket.key} · {bucket.rate}% · {bucket.positive}/{bucket.total}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="studio-panel p-5">
        <p className="studio-kicker">Recent touchpoints</p>
        {interactions.length === 0 ? (
          <p className="mt-3 text-sm text-[#8aa0a8]">The ledger is empty until the first logged call or email.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {interactions.map((item) => (
              <li key={item.id} className="rounded-xl border border-white/10 p-3">
                <p className="text-sm text-[#d4af6a]">
                  {item.vendorName} · {CHANNEL_LABELS[item.channel]} · {item.direction} · {item.outcome.replaceAll("_", " ")}
                </p>
                <p className="mt-1">{item.summary}</p>
                {item.lessonLearned ? (
                  <p className="mt-1 text-sm text-[#8aa0a8]">Lesson: {item.lessonLearned}</p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { followUpRelativeLabel } from "@/lib/studio-dates";
import type { TodayAgenda, TodayQueueItem } from "@/lib/studio-today";

type SnoozeOption = "1d" | "3d" | "1w" | "custom" | "complete";

function Section({
  title,
  items,
  empty,
  today,
  onSnooze,
}: {
  title: string;
  items: TodayQueueItem[];
  empty: string;
  today: string;
  onSnooze?: (item: TodayQueueItem, option: SnoozeOption, customDate?: string) => void;
}) {
  return (
    <section className="card p-5">
      <h2 className="font-serif text-2xl text-[var(--studio-ink)]">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--studio-muted)]">{empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className="rounded-[12px] border border-[var(--nl-border)] bg-[var(--nl-surface-subtle)] p-4"
              data-testid={`today-item-${item.id}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--studio-ink)]">{item.label}</p>
                  <p className="mt-1 text-sm text-[var(--studio-muted)]">{item.subtitle}</p>
                  <p className="mt-1 text-xs text-[var(--studio-muted)]">
                    {followUpRelativeLabel(item.dueDate, today) || item.dueDate}
                    {item.overdue ? " · overdue" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.vendorId ? (
                    <Link
                      href={`/admin/vendors?vendor=${encodeURIComponent(item.vendorId)}`}
                      className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs"
                    >
                      Pipeline
                    </Link>
                  ) : null}
                  {(item.interactionId || item.relationshipId || item.exceptionId) && onSnooze ? (
                    <>
                      {(["1d", "3d", "1w", "custom"] as const).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs"
                          data-testid={`snooze-${option}-${item.id}`}
                          onClick={() => onSnooze(item, option)}
                        >
                          {option === "custom" ? "Custom" : `Snooze ${option}`}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn btn-teal min-h-9 px-3 py-1.5 text-xs"
                        data-testid={`snooze-complete-${item.id}`}
                        onClick={() => onSnooze(item, "complete")}
                      >
                        Complete
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function TodayStudio({
  agenda,
  greeting,
}: {
  agenda: TodayAgenda;
  greeting: string;
}) {
  const { today } = agenda;
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [customFor, setCustomFor] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState("");

  const total = useMemo(
    () =>
      agenda.callsDue.length +
      agenda.followUps.length +
      agenda.licenseAlerts.length +
      agenda.revokeTasks.length +
      agenda.renewalReminders.length +
      agenda.openReviews.length,
    [agenda],
  );

  async function snoozeItem(
    item: TodayQueueItem,
    option: SnoozeOption,
    date?: string,
  ) {
    if (!item.interactionId && !item.relationshipId && !item.exceptionId) return;
    setMessage("");
    const body: Record<string, string> = {
      action: option === "complete" ? "complete" : "snooze",
      submissionId: `${item.id}-${option}-${date ?? ""}-${Date.now()}`,
    };
    if (item.interactionId) body.interactionId = item.interactionId;
    else if (item.relationshipId) body.relationshipId = item.relationshipId;
    else if (item.exceptionId) body.exceptionId = item.exceptionId;
    if (option !== "complete") body.snooze = option;
    if (option === "custom" && date) body.customDate = date;

    const response = await fetch("/api/admin/follow-ups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 409) {
      setMessage("Another save landed first. Refresh and try again.");
      return;
    }
    if (!response.ok) {
      setMessage("Could not save that follow-up.");
      return;
    }
    router.refresh();
  }

  function onSnooze(item: TodayQueueItem, option: SnoozeOption) {
    if (option === "custom") {
      setCustomFor(item.id);
      return;
    }
    void snoozeItem(item, option);
  }

  return (
    <div className="space-y-6" data-testid="today-studio">
      <header>
        <p className="studio-kicker">Today</p>
        <h1 className="font-serif text-4xl text-[var(--studio-ink)]">
          {greeting}, Patrick
        </h1>
        <p className="mt-2 text-sm text-[var(--studio-muted)]">
          {total} open item{total === 1 ? "" : "s"} for {agenda.today}. Data is derived
          from stored interactions, relationships, and pipeline state.
        </p>
        <p className="mt-2 text-sm">
          <Link href="/admin?view=focus" className="text-[var(--studio-teal)] underline">
            Open Focus tools
          </Link>
        </p>
        {message ? (
          <p className="mt-3 text-sm text-amber-800" role="status">
            {message}
          </p>
        ) : null}
      </header>

      <Section
        title="Calls due today"
        items={agenda.callsDue}
        empty="No scheduled call follow-ups today."
        today={today}
        onSnooze={onSnooze}
      />
      <Section
        title="Follow-ups"
        items={agenda.followUps}
        empty="No overdue or due follow-ups."
        today={today}
        onSnooze={onSnooze}
      />
      <Section
        title="License expiry (45 days)"
        items={agenda.licenseAlerts}
        empty="No licenses or COI policies expiring in the next 45 days."
        today={today}
      />
      <Section
        title="Seal revoke tasks"
        items={agenda.revokeTasks}
        empty="No license or COI expiry has been lapsed for 14 days."
        today={today}
      />
      <Section
        title="Renewal reminders"
        items={agenda.renewalReminders}
        empty="No paid founding terms are 60 or 30 days from renewal."
        today={today}
      />
      <Section
        title="Open reviews"
        items={agenda.openReviews}
        empty="No open applications, billing flags, or exceptions."
        today={today}
        onSnooze={onSnooze}
      />

      {customFor ? (
        <CustomSnoozePanel
          customDate={customDate}
          setCustomDate={setCustomDate}
          onCancel={() => setCustomFor(null)}
          onSave={() => {
            const item = [
              ...agenda.callsDue,
              ...agenda.followUps,
              ...agenda.openReviews,
            ].find((row) => row.id === customFor);
            if (!item) return;
            void snoozeItem(item, "custom", customDate).then(() => setCustomFor(null));
          }}
        />
      ) : null}
    </div>
  );
}

function CustomSnoozePanel({
  customDate,
  setCustomDate,
  onCancel,
  onSave,
}: {
  customDate: string;
  setCustomDate: (value: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <div className="card p-5" data-testid="snooze-custom-panel">
      <h3 className="font-serif text-xl">Custom snooze date</h3>
      <input
        type="date"
        className="mt-3 w-full max-w-xs rounded-lg border border-[var(--nl-border)] px-3 py-2"
        value={customDate}
        onChange={(event) => setCustomDate(event.target.value)}
      />
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-teal" onClick={onSave}>
          Save snooze
        </button>
      </div>
    </div>
  );
}
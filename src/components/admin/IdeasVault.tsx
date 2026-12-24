"use client";

import { FormEvent, useState } from "react";
import type { Idea, IdeaStatus } from "@/lib/types";

const STATUSES: IdeaStatus[] = ["captured", "exploring", "active", "parked"];

export function IdeasVault({ initialIdeas }: { initialIdeas: Idea[] }) {
  const [ideas, setIdeas] = useState(initialIdeas);
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const response = await fetch("/api/ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        category: form.get("category"),
        notes: form.get("notes"),
        status: "captured",
      }),
    });
    if (!response.ok) {
      setMessage("Could not save that idea.");
      return;
    }
    const data = (await response.json()) as { idea: Idea };
    setIdeas((current) => [data.idea, ...current]);
    setMessage("Captured.");
    formEl.reset();
  }

  async function updateStatus(id: string, status: IdeaStatus) {
    const response = await fetch("/api/ideas", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!response.ok) return;
    const data = (await response.json()) as { idea: Idea };
    setIdeas((current) => current.map((idea) => (idea.id === id ? data.idea : idea)));
  }

  return (
    <div className="space-y-6">
      <section className="studio-panel p-5">
        <p className="studio-kicker">Ideas Vault</p>
        <h2 className="mt-2 font-serif text-3xl">Capture it and keep moving</h2>
        <p className="mt-2 text-sm text-[#8aa0a8]">
          Jot a business idea anytime. No analysis required — mark it down as one of many ideas to come.
        </p>
        <form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-3">
          <label className="text-sm">
            Title
            <input
              name="title"
              required
              className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
            />
          </label>
          <label className="text-sm">
            Category
            <input
              name="category"
              required
              placeholder="Distribution & Sponsors"
              className="mt-2 min-h-11 w-full rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-white"
            />
          </label>
          <label className="text-sm">
            Notes
            <textarea
              name="notes"
              className="mt-2 min-h-24 w-full rounded-xl border border-white/10 bg-[#090d10] p-3 text-white"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-teal" type="submit">
              Save idea
            </button>
            {message ? <p className="text-sm text-[#d4af6a]">{message}</p> : null}
          </div>
        </form>
      </section>

      <section className="space-y-3">
        {ideas.map((idea) => (
          <article key={idea.id} className="studio-panel p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="studio-kicker">{idea.category}</p>
                <h3 className="mt-1 font-serif text-2xl">{idea.title}</h3>
              </div>
              <select
                value={idea.status}
                onChange={(event) => void updateStatus(idea.id, event.target.value as IdeaStatus)}
                className="min-h-10 rounded-lg border border-[#2a353a] bg-[#12181b] px-3 text-sm text-white"
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
            {idea.notes ? <p className="mt-3 text-sm text-[#d5e0e3]">{idea.notes}</p> : null}
          </article>
        ))}
      </section>
    </div>
  );
}

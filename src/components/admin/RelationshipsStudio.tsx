"use client";

import { useEffect, useMemo, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import {
  RELATIONSHIP_KPI_IDS,
  RELATIONSHIP_KPI_LABELS,
  RELATIONSHIP_ROLES,
  RELATIONSHIP_WARMTH,
  addDaysIso,
  applyRelationshipView,
  relationshipHeyDraft,
  relationshipKpiCounts,
  todayIsoDate,
  type RelationshipContact,
  type RelationshipKpiId,
  type RelationshipRole,
  type RelationshipWarmth,
} from "@/lib/relationships";
import {
  followUpRelativeLabel,
  formatCalendarDate,
} from "@/lib/studio-dates";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";

type ContactForm = {
  name: string;
  org: string;
  role: RelationshipRole;
  phone: string;
  email: string;
  warmth: RelationshipWarmth;
  lastTouchDate: string;
  lastNote: string;
  nextFollowUpDate: string;
};

type HeyDraftForm = {
  to: string;
  subject: string;
  body: string;
};

const emptyForm = (): ContactForm => ({
  name: "",
  org: "",
  role: "Founder / Owner",
  phone: "",
  email: "",
  warmth: "Warm",
  lastTouchDate: "",
  lastNote: "",
  nextFollowUpDate: "",
});

const fieldClass = "mt-1 min-h-10 w-full rounded-xl border px-3 text-sm";
const fieldStyle = {
  borderColor: "var(--studio-line)",
  background: "#ffffff",
  color: "var(--studio-ink)",
} as const;

export function RelationshipsStudio({
  initial,
  initialTodayIso,
}: {
  initial: RelationshipContact[];
  initialTodayIso: string;
}) {
  const [today, setToday] = useState(initialTodayIso);
  const [contacts, setContacts] = useState(initial);
  const [kpi, setKpi] = useState<RelationshipKpiId>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<ContactForm>(emptyForm);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [touchId, setTouchId] = useState<string | null>(null);
  const [touchNote, setTouchNote] = useState("");
  const [touchFollowUp, setTouchFollowUp] = useState("");
  const [heyId, setHeyId] = useState<string | null>(null);
  const [heyForm, setHeyForm] = useState<HeyDraftForm>({
    to: "",
    subject: "",
    body: "",
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setToday(todayIsoDate());
  }, []);

  const counts = useMemo(
    () => relationshipKpiCounts(contacts, today),
    [contacts, today],
  );
  const rows = useMemo(
    () => applyRelationshipView(contacts, kpi, today),
    [contacts, kpi, today],
  );
  const record = useMemo(
    () => contacts.find((contact) => contact.id === recordId) ?? null,
    [contacts, recordId],
  );

  useEffect(() => {
    if (!addOpen && !recordId) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (addOpen) {
        setAddOpen(false);
        return;
      }
      closeRecord();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [addOpen, recordId]);

  useEffect(() => {
    function onCloseDrawers() {
      setAddOpen(false);
      setRecordId(null);
      setTouchId(null);
      setHeyId(null);
    }
    window.addEventListener("studio:close-drawers", onCloseDrawers);
    return () => window.removeEventListener("studio:close-drawers", onCloseDrawers);
  }, []);

  async function refresh() {
    const response = await fetch("/api/relationships");
    if (!response.ok) return;
    const data = (await response.json()) as { contacts?: RelationshipContact[] };
    if (Array.isArray(data.contacts)) setContacts(data.contacts);
  }

  function applyKpi(next: RelationshipKpiId) {
    setKpi(next);
  }

  function closeRecord() {
    setRecordId(null);
    setTouchId(null);
    setHeyId(null);
  }

  function openRecord(contact: RelationshipContact) {
    setAddOpen(false);
    setRecordId(contact.id);
    setTouchId(null);
    setHeyId(null);
    setMessage("");
  }

  function openTouch(contact: RelationshipContact) {
    setAddOpen(false);
    setRecordId(contact.id);
    setHeyId(null);
    setTouchId(contact.id);
    setTouchNote(contact.lastNote);
    setTouchFollowUp(contact.nextFollowUpDate ?? "");
    setMessage("");
  }

  function openHey(contact: RelationshipContact) {
    const draft = relationshipHeyDraft(contact);
    setAddOpen(false);
    setRecordId(contact.id);
    setTouchId(null);
    setHeyId(contact.id);
    setHeyForm({
      to: draft.to,
      subject: draft.subject,
      body: draft.body,
    });
    setMessage("");
  }

  async function saveContact() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/relationships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as {
        contact?: RelationshipContact;
        error?: string;
      };
      if (!response.ok || !data.contact) {
        setMessage(data.error ?? "Could not save that contact.");
        return;
      }
      setAddOpen(false);
      setForm(emptyForm());
      setKpi("all");
      await refresh();
      setMessage(`${data.contact.name} is on the Relationships list.`);
    } finally {
      setBusy(false);
    }
  }

  async function saveTouch() {
    if (!touchId) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/relationships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: touchId,
          action: "log_touch",
          lastNote: touchNote,
          lastTouchDate: today,
          nextFollowUpDate: touchFollowUp,
        }),
      });
      const data = (await response.json()) as {
        contact?: RelationshipContact;
        error?: string;
      };
      if (!response.ok || !data.contact) {
        setMessage(data.error ?? "Could not log that touch.");
        return;
      }
      setTouchId(null);
      await refresh();
      setMessage(`Logged a touch for ${data.contact.name}.`);
    } finally {
      setBusy(false);
    }
  }

  async function saveWarmth(contact: RelationshipContact, warmth: RelationshipWarmth) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/relationships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: contact.id,
          action: "update",
          warmth,
        }),
      });
      const data = (await response.json()) as {
        contact?: RelationshipContact;
        error?: string;
      };
      if (!response.ok || !data.contact) {
        setMessage(data.error ?? "Could not update warmth.");
        return;
      }
      await refresh();
      setMessage(`${data.contact.name} is now ${data.contact.warmth}.`);
    } finally {
      setBusy(false);
    }
  }

  async function saveHeyDraft() {
    if (!heyId) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/actions/hey-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactId: heyId,
          to: heyForm.to,
          subject: heyForm.subject,
          body: heyForm.body,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        webhook?: { reason?: string };
      };
      if (!response.ok) {
        setMessage(data.error ?? "Could not save that HEY draft.");
        return;
      }
      setMessage(
        data.ok
          ? "Asked Grok Bot to save this draft in HEY. Nothing was sent."
          : data.webhook?.reason || "HEY draft was prepared. Nothing was sent.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestFollowUp(contact: RelationshipContact) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/relationships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "followup_requested",
          id: contact.id,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setMessage(data.error ?? "Could not request that follow-up.");
        return;
      }
      setMessage(`Follow-up prep requested for ${contact.name}.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="studio-kicker">Observed contacts</p>
          <p className="studio-muted mt-1 max-w-2xl text-sm">
            A short list of people Patrick actually knows. Every row ends in a next action.
          </p>
          <p
            className="studio-muted mt-2 text-xs"
            data-testid="relationships-today"
            data-today={today}
          >
            Today {formatCalendarDate(today)}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-teal"
          data-testid="relationships-add"
          onClick={() => {
            closeRecord();
            setForm(emptyForm());
            setAddOpen(true);
            setMessage("");
          }}
        >
          + Add Contact
        </button>
      </section>

      <section className="studio-kpi-strip">
        {RELATIONSHIP_KPI_IDS.map((id) => {
          const active = kpi === id;
          return (
            <button
              key={id}
              type="button"
              className={`studio-panel studio-kpi-tile p-4 text-left ${
                active ? "studio-kpi-tile-active" : ""
              }`}
              data-testid={`relationships-kpi-${id}`}
              data-active={active ? "true" : "false"}
              aria-pressed={active}
              onClick={() => applyKpi(id)}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="studio-kicker leading-4">{RELATIONSHIP_KPI_LABELS[id]}</p>
                <ProvenancePill tag={STUDIO_PROVENANCE.relationships} />
              </div>
              <p className="studio-metric mt-2 text-2xl">{counts[id]}</p>
            </button>
          );
        })}
      </section>

      {kpi !== "all" ? (
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="relationships-filter-pill"
        >
          <span
            className="rounded-full border px-3 py-1 text-sm"
            style={{
              borderColor: "var(--studio-line)",
              background: "#fdfbf7",
              color: "var(--studio-ink)",
            }}
          >
            {RELATIONSHIP_KPI_LABELS[kpi]}
          </span>
          <button
            type="button"
            className="studio-muted rounded-full px-3 py-1 text-sm"
            data-testid="relationships-filter-reset"
            onClick={() => applyKpi("all")}
          >
            Reset to All
          </button>
        </div>
      ) : null}

      {message ? (
        <p className="text-sm" style={{ color: "var(--studio-gold)" }} data-testid="relationships-message">
          {message}
        </p>
      ) : null}

      <section className="space-y-3" data-testid="relationships-list">
        {rows.length === 0 ? (
          <div className="studio-panel p-5" data-testid="relationships-empty">
            <p className="studio-muted text-sm">
              No contacts match this filter. Reset to All to see the full list.
            </p>
            <button
              type="button"
              className="btn btn-ghost mt-3"
              onClick={() => applyKpi("all")}
            >
              Reset to All
            </button>
          </div>
        ) : (
          rows.map((contact) => {
            const overdue =
              Boolean(contact.nextFollowUpDate) &&
              (contact.nextFollowUpDate ?? "") < today;
            const followUpLabel = followUpRelativeLabel(
              contact.nextFollowUpDate,
              today,
            );
            return (
              <article
                key={contact.id}
                className="studio-panel cursor-pointer p-4"
                data-testid="relationships-row"
                data-contact-id={contact.id}
                data-warmth={contact.warmth}
                data-role={contact.role}
                data-overdue={overdue ? "true" : "false"}
                onClick={() => openRecord(contact)}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <button
                      type="button"
                      className="text-left font-serif text-2xl tracking-tight"
                      style={{ color: "var(--studio-ink)" }}
                      data-testid="relationship-contact-name"
                      onClick={(event) => {
                        event.stopPropagation();
                        openRecord(contact);
                      }}
                    >
                      {contact.name}
                    </button>
                    <p className="studio-muted mt-1 text-sm">
                      {contact.org} · {contact.role} · {contact.warmth}
                    </p>
                    <p className="mt-2 text-sm" style={{ color: "var(--studio-ink)" }}>{contact.lastNote}</p>
                    <p className="studio-muted mt-2 text-xs">
                      {contact.phone ? `${contact.phone} · ` : ""}
                      {contact.email ? `${contact.email} · ` : ""}
                      Last touch {formatCalendarDate(contact.lastTouchDate)} · Follow-up{" "}
                      {formatCalendarDate(contact.nextFollowUpDate)}
                      {followUpLabel ? ` · ${followUpLabel}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      data-testid="relationships-log-touch"
                      onClick={(event) => {
                        event.stopPropagation();
                        openTouch(contact);
                      }}
                    >
                      Log Touch
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      data-testid="relationships-draft-hey"
                      onClick={(event) => {
                        event.stopPropagation();
                        openHey(contact);
                      }}
                    >
                      Draft in HEY
                    </button>
                    <button
                      type="button"
                      className="btn btn-teal"
                      data-testid="relationships-nudge"
                      onClick={(event) => {
                        event.stopPropagation();
                        void requestFollowUp(contact);
                      }}
                    >
                      Nudge / Follow-Up
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>

      <div
        className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-200 ${
          addOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close add contact"
          className="studio-overlay absolute inset-0"
          onClick={() => setAddOpen(false)}
        />
        <aside
          data-testid="relationships-add-drawer"
          className={`studio-drawer absolute inset-y-0 right-0 flex w-full max-w-md flex-col transition-transform duration-300 ${
            addOpen ? "translate-x-0" : "translate-x-full"
          }`}
          role="dialog"
          aria-modal="true"
          aria-hidden={!addOpen}
        >
          <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: "var(--studio-line)" }}>
            <p className="studio-kicker">Add Contact</p>
            <button
              type="button"
              className="studio-muted rounded-full px-3 py-1.5 text-sm"
              onClick={() => setAddOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-6">
            <ContactFields form={form} onChange={setForm} />
            <button
              type="button"
              className="btn btn-teal mt-5"
              data-testid="relationships-add-save"
              disabled={busy}
              onClick={() => void saveContact()}
            >
              Save Contact
            </button>
          </div>
        </aside>
      </div>

      <div
        className={`fixed inset-0 z-50 overflow-hidden transition-opacity duration-200 ${
          record ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button
          type="button"
          aria-label="Close contact record"
          className="studio-overlay absolute inset-0"
          onClick={closeRecord}
        />
        <aside
          data-testid="relationship-record-drawer"
          className={`studio-drawer absolute inset-y-0 right-0 flex w-full flex-col transition-transform duration-300 ${
            record ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ maxWidth: 500, width: "min(500px, 100%)" }}
          role="dialog"
          aria-modal="true"
          aria-hidden={!record}
        >
          {record ? (
            <>
              <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: "var(--studio-line)" }}>
                <p className="studio-kicker">Contact record</p>
                <button
                  type="button"
                  className="studio-muted rounded-full px-3 py-1.5 text-sm"
                  onClick={closeRecord}
                >
                  Close
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-6 py-6">
                <h2 className="font-serif text-3xl tracking-tight" style={{ color: "var(--studio-ink)" }}>
                  {record.name}
                </h2>
                <p className="studio-muted mt-2 text-sm">
                  {record.org} · {record.role}
                </p>
                <p className="studio-muted mt-2 text-xs">
                  {record.phone ? `${record.phone} · ` : "No phone on file · "}
                  {record.email ? record.email : "No email on file"}
                </p>

                <section className="mt-6">
                  <p className="studio-kicker">Touch history</p>
                  <dl className="mt-3 space-y-2 text-sm">
                    <div>
                      <dt className="studio-muted text-xs">Last touch</dt>
                      <dd className="studio-mono mt-1">{formatCalendarDate(record.lastTouchDate) || "None yet"}</dd>
                    </div>
                    <div>
                      <dt className="studio-muted text-xs">Note</dt>
                      <dd className="mt-1">{record.lastNote || "No note on file."}</dd>
                    </div>
                    <div>
                      <dt className="studio-muted text-xs">Next follow-up</dt>
                      <dd className="studio-mono mt-1">
                        {formatCalendarDate(record.nextFollowUpDate) || "None scheduled"}
                        {followUpRelativeLabel(record.nextFollowUpDate, today)
                          ? ` · ${followUpRelativeLabel(record.nextFollowUpDate, today)}`
                          : ""}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="mt-6">
                  <p className="studio-kicker">Notes</p>
                  <p className="mt-2 text-sm" style={{ color: "var(--studio-ink)" }}>
                    {record.lastNote || "No notes yet. Log a touch to add the latest note."}
                  </p>
                </section>

                <section className="mt-6">
                  <p className="studio-kicker">Status and warmth</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {RELATIONSHIP_WARMTH.map((warmth) => {
                      const active = record.warmth === warmth;
                      return (
                        <button
                          key={warmth}
                          type="button"
                          className="rounded-full px-3 py-1 text-sm"
                          disabled={busy}
                          style={
                            active
                              ? { background: "var(--studio-teal)", color: "#fdfbf7" }
                              : { border: "1px solid var(--studio-line)", color: "var(--studio-ink)" }
                          }
                          onClick={() => void saveWarmth(record, warmth)}
                        >
                          {warmth}
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="mt-6 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => openTouch(record)}
                  >
                    Log Touch
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => openHey(record)}
                  >
                    Draft in HEY
                  </button>
                  <button
                    type="button"
                    className="btn btn-teal"
                    onClick={() => void requestFollowUp(record)}
                  >
                    Nudge
                  </button>
                </section>

                {touchId === record.id ? (
                  <div
                    className="mt-4 rounded-2xl border p-4"
                    style={{ borderColor: "var(--studio-line)" }}
                    data-testid="relationships-touch-editor"
                  >
                    <p className="studio-kicker">Log Touch</p>
                    <label className="studio-muted mt-3 block text-sm">
                      Last note
                      <input
                        value={touchNote}
                        onChange={(event) => setTouchNote(event.target.value)}
                        className={fieldClass}
                        style={fieldStyle}
                        data-testid="relationships-touch-note"
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        data-testid="relationships-touch-plus-14"
                        onClick={() => setTouchFollowUp(addDaysIso(today, 14))}
                      >
                        +14d
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        data-testid="relationships-touch-plus-30"
                        onClick={() => setTouchFollowUp(addDaysIso(today, 30))}
                      >
                        +30d
                      </button>
                      <input
                        type="date"
                        value={touchFollowUp}
                        onChange={(event) => setTouchFollowUp(event.target.value)}
                        className="min-h-10 rounded-xl border px-3 text-sm"
                        style={fieldStyle}
                        data-testid="relationships-touch-date"
                      />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-teal"
                        data-testid="relationships-touch-save"
                        disabled={busy}
                        onClick={() => void saveTouch()}
                      >
                        Save Touch
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setTouchId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}

                {heyId === record.id ? (
                  <div
                    className="mt-4 rounded-2xl border p-4"
                    style={{ borderColor: "var(--studio-line)" }}
                    data-testid="relationships-hey-editor"
                  >
                    <p className="studio-kicker">Draft in HEY</p>
                    <p className="studio-muted mt-2 text-xs">
                      From: patrick@napleslist.com · Account 920196 · Draft only, never sent
                    </p>
                    {!record.email?.trim() ? (
                      <p className="mt-3 text-sm" style={{ color: "var(--studio-coral)" }}>
                        No email is on file for {record.name}. Add a recipient before saving this draft.
                      </p>
                    ) : null}
                    <label className="studio-muted mt-3 block text-sm">
                      To
                      <input
                        value={heyForm.to}
                        onChange={(event) =>
                          setHeyForm((current) => ({ ...current, to: event.target.value }))
                        }
                        placeholder={record.email?.trim() ? undefined : "No email on file"}
                        className={fieldClass}
                        style={fieldStyle}
                      />
                    </label>
                    <label className="studio-muted mt-3 block text-sm">
                      Subject
                      <input
                        value={heyForm.subject}
                        onChange={(event) =>
                          setHeyForm((current) => ({
                            ...current,
                            subject: event.target.value,
                          }))
                        }
                        className={fieldClass}
                        style={fieldStyle}
                      />
                    </label>
                    <label className="studio-muted mt-3 block text-sm">
                      Body
                      <textarea
                        value={heyForm.body}
                        onChange={(event) =>
                          setHeyForm((current) => ({
                            ...current,
                            body: event.target.value,
                          }))
                        }
                        rows={6}
                        className="mt-1 w-full rounded-xl border px-3 py-2 text-sm"
                        style={fieldStyle}
                      />
                    </label>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-teal"
                        disabled={busy}
                        onClick={() => void saveHeyDraft()}
                      >
                        Save to HEY Drafts
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setHeyId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function ContactFields({
  form,
  onChange,
}: {
  form: ContactForm;
  onChange: (next: ContactForm) => void;
}) {
  function set<K extends keyof ContactForm>(key: K, value: ContactForm[K]) {
    onChange({ ...form, [key]: value });
  }

  return (
    <div className="space-y-3">
      <Field label="Name" value={form.name} onChange={(value) => set("name", value)} testId="relationships-add-name" />
      <Field label="Org" value={form.org} onChange={(value) => set("org", value)} testId="relationships-add-org" />
      <label className="studio-muted block text-sm">
        Role
        <select
          value={form.role}
          onChange={(event) => set("role", event.target.value as RelationshipRole)}
          className={fieldClass}
          style={fieldStyle}
          data-testid="relationships-add-role"
        >
          {RELATIONSHIP_ROLES.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>
      </label>
      <Field label="Phone" value={form.phone} onChange={(value) => set("phone", value)} />
      <Field label="Email" value={form.email} onChange={(value) => set("email", value)} />
      <label className="studio-muted block text-sm">
        Warmth
        <select
          value={form.warmth}
          onChange={(event) => set("warmth", event.target.value as RelationshipWarmth)}
          className={fieldClass}
          style={fieldStyle}
          data-testid="relationships-add-warmth"
        >
          {RELATIONSHIP_WARMTH.map((warmth) => (
            <option key={warmth} value={warmth}>
              {warmth}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Last touch date"
        value={form.lastTouchDate}
        onChange={(value) => set("lastTouchDate", value)}
        type="date"
      />
      <Field
        label="Last note"
        value={form.lastNote}
        onChange={(value) => set("lastNote", value)}
        testId="relationships-add-note"
      />
      <Field
        label="Next follow-up date"
        value={form.nextFollowUpDate}
        onChange={(value) => set("nextFollowUpDate", value)}
        type="date"
        testId="relationships-add-followup"
      />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  testId,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  testId?: string;
}) {
  return (
    <label className="studio-muted block text-sm">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={fieldClass}
        style={fieldStyle}
        data-testid={testId}
      />
    </label>
  );
}

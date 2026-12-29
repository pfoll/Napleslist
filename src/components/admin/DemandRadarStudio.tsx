"use client";

import { useEffect, useMemo, useState } from "react";
import { ProvenancePill } from "@/components/admin/ProvenancePill";
import {
  applyDemandRadarKpiView,
  DEMAND_RADAR_KPI_PILLS,
  demandRadarKpiSort,
  filterDemandRadarByKpi,
  type DemandRadarKpiId,
  type DemandRadarSortKey,
} from "@/lib/demand-radar-kpi";
import {
  MONETIZATION_PLAYS,
  type EnrichedDemandRadarCategory,
  type EnrichedDemandRadarMatrix,
  type MonetizationPlay,
} from "@/lib/demand-radar";
import { STUDIO_PROVENANCE } from "@/lib/studio-provenance";

const PLAY_COLORS: Record<MonetizationPlay, string> = {
  "Priority Anchor & Lead Rental": "#c5a059",
  "Fast-Start Preferred & Lead Rental": "#0e5664",
  "Established / High-Competition": "#4b5e64",
};

const CHART_LINE = "#E6E0D4";
const CHART_TEAL = "#0e5664";
const CHART_MUTED = "#4b5e64";

type SortKey = DemandRadarSortKey;

const fieldClass =
  "min-h-10 rounded-full border px-3 text-sm";
const fieldStyle = {
  borderColor: "var(--studio-line)",
  background: "#ffffff",
  color: "var(--studio-ink)",
} as const;

export function DemandRadarUploadPanel({
  onSaved,
}: {
  onSaved?: (matrix: EnrichedDemandRadarMatrix) => void;
}) {
  const [uploadText, setUploadText] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function uploadMatrix() {
    setBusy(true);
    setMessage("");
    try {
      const payload = JSON.parse(uploadText) as unknown;
      const response = await fetch("/api/demand-radar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as EnrichedDemandRadarMatrix & { error?: string };
      if (!response.ok) {
        setMessage(data.error ?? "Could not save Demand Radar.");
        return;
      }
      setUploadText("");
      setMessage(`Saved ${data.categories.length} categories to private Demand Radar storage.`);
      onSaved?.(data);
    } catch {
      setMessage("Paste a valid Demand Radar JSON matrix.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="studio-kicker">Upload private matrix</p>
      <p className="studio-muted mt-1 text-sm">
        Paste the Demand Radar JSON. It is stored at ops/demand-radar.json with private Blob access.
      </p>
      <textarea
        value={uploadText}
        onChange={(event) => setUploadText(event.target.value)}
        placeholder='{"title":"Naples Demand Radar","categories":[...]}'
        className="mt-3 min-h-32 w-full rounded-xl border p-3 text-sm"
        style={{
          borderColor: "var(--studio-line)",
          background: "#ffffff",
          color: "var(--studio-ink)",
        }}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="btn btn-teal" type="button" disabled={busy || !uploadText.trim()} onClick={() => void uploadMatrix()}>
          Save to private storage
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

export function DemandRadarStudio({ initial }: { initial: EnrichedDemandRadarMatrix }) {
  const [matrix, setMatrix] = useState(initial);
  const [play, setPlay] = useState<MonetizationPlay | "all">("all");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("mismatch_score");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [kpiMode, setKpiMode] = useState<DemandRadarKpiId | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [promoted, setPromoted] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped = filterDemandRadarByKpi(matrix.categories, kpiMode)
      .filter((row) => (play === "all" ? true : row.monetizationPlay === play))
      .filter((row) => (q ? String(row.category ?? "").toLowerCase().includes(q) : true));
    return applyDemandRadarKpiView(scoped, kpiMode, sortKey, sortDir);
  }, [matrix.categories, play, query, sortKey, sortDir, kpiMode]);

  const selectedRow = useMemo(
    () => matrix.categories.find((row) => row.category === selectedCategory) ?? null,
    [matrix.categories, selectedCategory],
  );

  useEffect(() => {
    if (!settingsOpen && !selectedCategory) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (settingsOpen) {
        setSettingsOpen(false);
        return;
      }
      setSelectedCategory(null);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [settingsOpen, selectedCategory]);

  useEffect(() => {
    function onCloseDrawers() {
      setSettingsOpen(false);
      setSelectedCategory(null);
    }
    window.addEventListener("studio:close-drawers", onCloseDrawers);
    return () => window.removeEventListener("studio:close-drawers", onCloseDrawers);
  }, []);

  function applyKpi(next: DemandRadarKpiId) {
    if (next === "categories") {
      setPlay("all");
      setQuery("");
    }
    const kpiSort = demandRadarKpiSort(next);
    setKpiMode(next);
    setSortKey(kpiSort.sortKey);
    setSortDir(kpiSort.sortDir);
  }

  function clearKpi() {
    setKpiMode(null);
    setSortKey("mismatch_score");
    setSortDir("desc");
  }

  function selectCategory(category: string) {
    setExpanded(category);
    setSelectedCategory(category);
    const visible = rows.some((row) => row.category === category);
    if (!visible) {
      setKpiMode(null);
      setPlay("all");
      setQuery("");
      setSortKey("mismatch_score");
      setSortDir("desc");
    }
  }

  async function refresh() {
    const response = await fetch("/api/demand-radar");
    if (response.ok) {
      setMatrix((await response.json()) as EnrichedDemandRadarMatrix);
    }
  }

  async function promote(category: string, prospect: EnrichedDemandRadarCategory["supply"]["sweet_spot_prospects"][number]) {
    const key = `${category}::${prospect.name}`;
    setBusy(true);
    const response = await fetch("/api/demand-radar/promote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        prospect: {
          name: prospect.name,
          rating: prospect.rating,
          reviews: prospect.reviews,
          website: prospect.website,
          phone: prospect.phone,
        },
      }),
    });
    setBusy(false);
    if (response.ok) {
      setPromoted((current) => ({ ...current, [key]: true }));
      setMessage(`${prospect.name} is in the vendor pipeline and triage queue.`);
      await refresh();
    } else {
      setMessage("Could not promote that prospect.");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          className="btn btn-ghost"
          data-testid="demand-radar-settings"
          onClick={() => setSettingsOpen(true)}
        >
          Settings
        </button>
      </div>

      <section className="studio-kpi-strip">
        <Stat
          id="categories"
          label="Categories"
          value={String(matrix.categories.length)}
          hint={matrix.pulled_at ? `Pulled ${matrix.pulled_at}` : "Awaiting private upload"}
          provenance={STUDIO_PROVENANCE.demandRadarCategories}
          active={kpiMode === "categories"}
          onClick={() => applyKpi("categories")}
        />
        <Stat
          id="sweet-spot"
          label="Sweet-spot operators"
          value={String(matrix.categories.reduce((sum, row) => sum + row.supply.sweet_spot_prospects.length, 0))}
          hint="4.7+ stars · 15-75 reviews"
          provenance={STUDIO_PROVENANCE.sweetSpotOperators}
          active={kpiMode === "sweet-spot"}
          onClick={() => applyKpi("sweet-spot")}
        />
        <Stat
          id="commercial-value"
          label="Monthly commercial value"
          value={`$${Math.round(matrix.categories.reduce((sum, row) => sum + row.demand.monthly_commercial_search_value, 0)).toLocaleString("en-US")}`}
          hint="Searches x CPC"
          provenance={STUDIO_PROVENANCE.monthlyCommercialValue}
          active={kpiMode === "commercial-value"}
          onClick={() => applyKpi("commercial-value")}
        />
        <Stat
          id="live-quotes"
          label="Live quote requests"
          value={String(matrix.categories.reduce((sum, row) => sum + row.quoteRequests, 0))}
          hint="Studio demand captured from homeowner quotes"
          provenance={STUDIO_PROVENANCE.liveQuoteRequests}
          active={kpiMode === "live-quotes"}
          onClick={() => applyKpi("live-quotes")}
        />
      </section>

      {matrix.empty ? (
        <section className="studio-panel p-5">
          <p className="studio-kicker">Private matrix</p>
          <h2 className="mt-2 font-serif text-3xl" style={{ color: "var(--studio-ink)" }}>
            Demand Radar is empty
          </h2>
          <p className="studio-muted mt-2 max-w-3xl text-sm">
            Open Settings to upload the private DataForSEO matrix. Prospect names, phones, and websites stay in private Vercel Blob storage and never enter the public repository.
          </p>
        </section>
      ) : (
        <section className="grid gap-5 xl:grid-cols-2">
          <ScatterPlot
            categories={matrix.categories}
            selectedCategory={selectedCategory}
            onSelectCategory={selectCategory}
          />
          <ParetoChart
            categories={matrix.categories}
            selectedCategory={selectedCategory}
            onSelectCategory={selectCategory}
          />
        </section>
      )}

      {kpiMode ? (
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="demand-radar-filter-pill"
        >
          <span
            className="rounded-full border px-3 py-1 text-sm"
            style={{
              borderColor: "var(--studio-line)",
              background: "#fdfbf7",
              color: "var(--studio-ink)",
            }}
          >
            {DEMAND_RADAR_KPI_PILLS[kpiMode]}
          </span>
          <button
            type="button"
            className="studio-muted rounded-full px-3 py-1 text-sm"
            data-testid="demand-radar-filter-clear"
            onClick={clearKpi}
          >
            Clear
          </button>
        </div>
      ) : null}

      {message ? (
        <p className="text-sm" style={{ color: "var(--studio-gold)" }}>
          {message}
        </p>
      ) : null}

      <section id="demand-radar-table" data-testid="demand-radar-table" className="studio-panel p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="studio-kicker">32-category operating table</p>
            <p className="studio-muted mt-1 flex flex-wrap items-center gap-2 text-sm">
              Default sort is mismatch score, highest first.
              <ProvenancePill tag={STUDIO_PROVENANCE.mismatchScore} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search categories"
              className={fieldClass}
              style={fieldStyle}
            />
            <select
              value={sortKey}
              onChange={(event) => setSortKey(event.target.value as SortKey)}
              className={fieldClass}
              style={fieldStyle}
            >
              <option value="mismatch_score">Mismatch Score</option>
              <option value="monthly_commercial_search_value">Commercial Value</option>
              <option value="naples_city_searches">Naples Searches</option>
              <option value="dma_searches">DMA Searches</option>
              <option value="cpc">CPC</option>
              <option value="top5_avg_reviews">Top-5 Avg Reviews</option>
              <option value="leader_reviews">Leader Reviews</option>
              <option value="quoteRequests">Quote Requests</option>
              <option value="sweet_spot">Sweet-spot operators</option>
              <option value="category">Category</option>
            </select>
            <button
              type="button"
              className="rounded-full border px-3 py-1 text-sm"
              style={{ borderColor: "var(--studio-line)", color: "var(--studio-ink)" }}
              onClick={() => setSortDir((value) => (value === "desc" ? "asc" : "desc"))}
            >
              {sortDir === "desc" ? "High to low" : "Low to high"}
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(["all", ...MONETIZATION_PLAYS] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setPlay(item)}
              className="rounded-full px-3 py-1 text-sm"
              style={
                play === item
                  ? { background: "var(--studio-teal)", color: "#fdfbf7" }
                  : { border: "1px solid var(--studio-line)", color: "var(--studio-ink)" }
              }
            >
              {item === "all" ? "All" : item}
            </button>
          ))}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm" style={{ color: "var(--studio-ink)" }}>
            <thead className="studio-muted text-xs uppercase tracking-[0.14em]">
              <tr>
                {["Category", "Naples", "DMA", "CPC", "$/mo", "Top-5 Avg", "Leader Rev", "FL Licensing", "Mismatch", "Quotes"].map((label) => (
                  <th key={label} className="px-2 py-2 font-semibold">
                    {label === "Mismatch" ? (
                      <span className="inline-flex items-center gap-2" title={STUDIO_PROVENANCE.mismatchScore.title}>
                        {label}
                        <ProvenancePill tag={STUDIO_PROVENANCE.mismatchScore} />
                      </span>
                    ) : label === "$/mo" ? (
                      <span className="inline-flex items-center gap-2" title={STUDIO_PROVENANCE.monthlyCommercialValue.title}>
                        {label}
                        <ProvenancePill tag={STUDIO_PROVENANCE.monthlyCommercialValue} />
                      </span>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const open = expanded === row.category;
                return (
                  <FragmentRow
                    key={row.category}
                    row={row}
                    open={open}
                    selected={selectedCategory === row.category}
                    promoted={promoted}
                    busy={busy}
                    onToggle={() => {
                      setExpanded(open ? null : row.category);
                      setSelectedCategory(open ? null : row.category);
                    }}
                    onPromote={promote}
                  />
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 ? <p className="studio-muted px-2 py-6">No categories match this filter.</p> : null}
        </div>
      </section>

      {settingsOpen ? (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close Demand Radar settings"
            className="studio-overlay absolute inset-0"
            onClick={() => setSettingsOpen(false)}
          />
          <div
            className="studio-panel absolute left-1/2 top-1/2 w-[min(560px,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Demand Radar settings"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="studio-kicker">Demand Radar settings</p>
              <button
                type="button"
                className="studio-muted rounded-full px-3 py-1.5 text-sm"
                onClick={() => setSettingsOpen(false)}
              >
                Close
              </button>
            </div>
            <DemandRadarUploadPanel
              onSaved={(next) => {
                setMatrix(next);
                setSettingsOpen(false);
              }}
            />
          </div>
        </div>
      ) : null}

      {selectedRow ? (
        <div className="fixed inset-0 z-40 overflow-hidden">
          <button
            type="button"
            aria-label="Close category detail"
            className="studio-overlay absolute inset-0"
            onClick={() => setSelectedCategory(null)}
          />
          <aside
            className="studio-drawer absolute inset-y-0 right-0 flex w-full max-w-[500px] flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedRow.category} detail`}
            data-testid="demand-radar-category-drawer"
          >
            <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: "var(--studio-line)" }}>
              <p className="studio-kicker">Category detail</p>
              <button
                type="button"
                className="studio-muted rounded-full px-3 py-1.5 text-sm"
                onClick={() => setSelectedCategory(null)}
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <h2 className="font-serif text-3xl tracking-tight" style={{ color: "var(--studio-ink)" }}>
                {selectedRow.category}
              </h2>
              <p className="mt-2 text-sm" style={{ color: PLAY_COLORS[selectedRow.monetizationPlay] }}>
                {selectedRow.monetizationPlay}
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="studio-kicker">Naples searches</dt>
                  <dd className="studio-mono mt-1">{selectedRow.demand.naples_city_searches.toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt className="studio-kicker">DMA searches</dt>
                  <dd className="studio-mono mt-1">{selectedRow.demand.dma_searches.toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt className="studio-kicker">CPC</dt>
                  <dd className="studio-mono mt-1">${selectedRow.demand.cpc_used_for_commercial_value.toFixed(2)}</dd>
                </div>
                <div>
                  <dt className="studio-kicker">Monthly value</dt>
                  <dd className="studio-mono mt-1">${Math.round(selectedRow.demand.monthly_commercial_search_value).toLocaleString("en-US")}</dd>
                </div>
                <div>
                  <dt className="studio-kicker">Mismatch</dt>
                  <dd className="studio-mono mt-1" style={{ color: "var(--studio-gold)" }}>
                    {selectedRow.mismatch_score.toFixed(0)}
                  </dd>
                </div>
                <div>
                  <dt className="studio-kicker">Quotes</dt>
                  <dd className="studio-mono mt-1">{selectedRow.quoteRequests}</dd>
                </div>
              </dl>
              <p className="studio-kicker mt-6">Sweet-spot Naples operators</p>
              <p className="studio-muted mt-1 text-xs">
                {selectedRow.vendorCount} Naples List vendors currently map to this trade · {selectedRow.supply.sweet_spot_count} sweet-spot prospects
              </p>
              <div className="mt-3 space-y-3">
                {selectedRow.supply.sweet_spot_prospects.map((prospect) => {
                  const key = `${selectedRow.category}::${prospect.name}`;
                  const done = Boolean(promoted[key]);
                  return (
                    <div key={key} className="rounded-xl border p-3" style={{ borderColor: "var(--studio-line)" }}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium">{prospect.name}</p>
                          <p className="studio-mono studio-muted text-xs">
                            {prospect.rating.toFixed(1)} stars · {prospect.reviews} reviews
                            {prospect.rank != null ? ` · Maps #${prospect.rank}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="rounded-full px-3 py-1 text-xs"
                          style={
                            done
                              ? { background: "var(--studio-teal)", color: "#fdfbf7" }
                              : { background: "var(--studio-gold)", color: "var(--studio-ink)" }
                          }
                          disabled={busy || done}
                          onClick={() => void promote(selectedRow.category, prospect)}
                        >
                          {done ? "Promoted" : "Promote to Outreach"}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {selectedRow.supply.sweet_spot_prospects.length === 0 ? (
                  <p className="studio-muted text-sm">No sweet-spot operators in this category yet.</p>
                ) : null}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function FragmentRow({
  row,
  open,
  selected,
  promoted,
  busy,
  onToggle,
  onPromote,
}: {
  row: EnrichedDemandRadarCategory;
  open: boolean;
  selected: boolean;
  promoted: Record<string, boolean>;
  busy: boolean;
  onToggle: () => void;
  onPromote: (
    category: string,
    prospect: EnrichedDemandRadarCategory["supply"]["sweet_spot_prospects"][number],
  ) => Promise<void>;
}) {
  return (
    <>
      <tr
        className="cursor-pointer border-t"
        style={{
          borderColor: "var(--studio-line)",
          background: selected ? "rgba(14, 86, 100, 0.06)" : undefined,
        }}
        onClick={onToggle}
      >
        <td className="px-2 py-3">
          <div className="font-medium">{row.category}</div>
          <div className="text-xs" style={{ color: PLAY_COLORS[row.monetizationPlay] }}>{row.monetizationPlay}</div>
        </td>
        <td className="studio-mono px-2 py-3">{row.demand.naples_city_searches.toLocaleString("en-US")}</td>
        <td className="studio-mono px-2 py-3">{row.demand.dma_searches.toLocaleString("en-US")}</td>
        <td className="studio-mono px-2 py-3">${row.demand.cpc_used_for_commercial_value.toFixed(2)}</td>
        <td className="studio-mono px-2 py-3">${Math.round(row.demand.monthly_commercial_search_value).toLocaleString("en-US")}</td>
        <td className="studio-mono px-2 py-3">{row.supply.top5_avg_reviews.toFixed(0)}</td>
        <td className="studio-mono px-2 py-3">{row.supply.leader_reviews.toLocaleString("en-US")}</td>
        <td className="px-2 py-3">{row.licensing ?? "n/a"}</td>
        <td className="studio-mono px-2 py-3" style={{ color: "var(--studio-gold)" }}>{row.mismatch_score.toFixed(0)}</td>
        <td className="studio-mono px-2 py-3">{row.quoteRequests}</td>
      </tr>
      {open ? (
        <tr className="border-t" style={{ borderColor: "var(--studio-line)", background: "#fdfbf7" }}>
          <td colSpan={10} className="px-3 py-4">
            <p className="studio-kicker">Sweet-spot Naples operators</p>
            <p className="studio-muted mt-1 text-xs">
              {row.vendorCount} Naples List vendors currently map to this trade · {row.supply.sweet_spot_count} sweet-spot prospects
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {row.supply.sweet_spot_prospects.map((prospect) => {
                const key = `${row.category}::${prospect.name}`;
                const done = Boolean(promoted[key]);
                return (
                  <div key={key} className="rounded-xl border p-3" style={{ borderColor: "var(--studio-line)", background: "#ffffff" }}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium">{prospect.name}</p>
                        <p className="studio-mono studio-muted text-xs">
                          {prospect.rating.toFixed(1)} stars · {prospect.reviews} reviews
                          {prospect.rank != null ? ` · Maps #${prospect.rank}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="rounded-full px-3 py-1 text-xs"
                        style={
                          done
                            ? { background: "var(--studio-teal)", color: "#fdfbf7" }
                            : { background: "var(--studio-gold)", color: "var(--studio-ink)" }
                        }
                        disabled={busy || done}
                        onClick={(event) => {
                          event.stopPropagation();
                          void onPromote(row.category, prospect);
                        }}
                      >
                        {done ? "Promoted" : "Promote to Outreach"}
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      {prospect.phone ? <span className="studio-mono">{prospect.phone}</span> : <span className="studio-muted">No phone listed</span>}
                      {prospect.website ? (
                        <a
                          href={prospect.website}
                          target="_blank"
                          rel="noreferrer"
                          className="underline"
                          style={{ color: "var(--studio-teal)" }}
                          onClick={(event) => event.stopPropagation()}
                        >
                          Website
                        </a>
                      ) : (
                        <span className="studio-muted">No website listed</span>
                      )}
                    </div>
                  </div>
                );
              })}
              {row.supply.sweet_spot_prospects.length === 0 ? (
                <p className="studio-muted text-sm">No sweet-spot operators in this category yet.</p>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function ScatterPlot({
  categories,
  selectedCategory,
  onSelectCategory,
}: {
  categories: EnrichedDemandRadarCategory[];
  selectedCategory: string | null;
  onSelectCategory: (category: string) => void;
}) {
  const [hover, setHover] = useState<EnrichedDemandRadarCategory | null>(null);
  const width = 560;
  const height = 340;
  const pad = { l: 52, r: 18, t: 18, b: 42 };
  const maxX = Math.max(80, ...categories.map((row) => row.supply.top5_avg_reviews));
  const maxY = Math.max(1, ...categories.map((row) => row.demand.monthly_commercial_search_value));
  const xSplit = median(categories.map((row) => row.supply.top5_avg_reviews));
  const ySplit = median(categories.map((row) => row.demand.monthly_commercial_search_value));
  const x = (value: number) => pad.l + (value / maxX) * (width - pad.l - pad.r);
  const y = (value: number) => height - pad.b - (value / maxY) * (height - pad.t - pad.b);

  return (
    <div className="studio-panel relative p-4">
      <p className="studio-kicker">Demand vs supply</p>
      <h2 className="mt-1 font-serif text-2xl" style={{ color: "var(--studio-ink)" }}>Sweet-spot scatter</h2>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full">
        <rect
          x={pad.l}
          y={pad.t}
          width={Math.max(0, x(xSplit) - pad.l)}
          height={Math.max(0, y(ySplit) - pad.t)}
          fill="rgba(197,160,89,0.14)"
        />
        <text x={pad.l + 8} y={pad.t + 16} fill="#c5a059" fontSize="11">
          High demand, thin supply
        </text>
        <line x1={pad.l} y1={height - pad.b} x2={width - pad.r} y2={height - pad.b} stroke={CHART_LINE} />
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={height - pad.b} stroke={CHART_LINE} />
        <line
          x1={x(xSplit)}
          y1={pad.t}
          x2={x(xSplit)}
          y2={height - pad.b}
          stroke="rgba(14, 86, 100, 0.28)"
          strokeDasharray="4 4"
        />
        <line
          x1={pad.l}
          y1={y(ySplit)}
          x2={width - pad.r}
          y2={y(ySplit)}
          stroke="rgba(14, 86, 100, 0.28)"
          strokeDasharray="4 4"
        />
        <text x={width / 2} y={height - 10} fill={CHART_MUTED} fontSize="11" textAnchor="middle">Top-5 avg reviews</text>
        <text x={14} y={height / 2} fill={CHART_MUTED} fontSize="11" transform={`rotate(-90 14 ${height / 2})`} textAnchor="middle">
          Monthly value
        </text>
        {categories.map((row) => {
          const active = hover?.category === row.category || selectedCategory === row.category;
          return (
            <circle
              key={row.category}
              data-testid="demand-radar-scatter-point"
              data-category={row.category}
              cx={x(row.supply.top5_avg_reviews)}
              cy={y(row.demand.monthly_commercial_search_value)}
              r={active ? 8 : 6}
              fill={PLAY_COLORS[row.monetizationPlay]}
              stroke={active ? CHART_TEAL : "transparent"}
              strokeWidth={active ? 2 : 0}
              opacity={0.94}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={`${row.category} scatter point`}
              onMouseEnter={() => setHover(row)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelectCategory(row.category)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelectCategory(row.category);
                }
              }}
            />
          );
        })}
      </svg>
      {hover ? (
        <div
          className="pointer-events-none absolute right-4 top-16 max-w-xs rounded-xl border p-3 text-xs shadow-xl"
          style={{
            borderColor: "var(--studio-line)",
            background: "#ffffff",
            color: "var(--studio-ink)",
          }}
        >
          <p className="font-medium">{hover.category}</p>
          <p className="studio-muted mt-1">{hover.monetizationPlay}</p>
          <p className="studio-mono mt-2">Naples {hover.demand.naples_city_searches.toLocaleString("en-US")} · DMA {hover.demand.dma_searches.toLocaleString("en-US")}</p>
          <p className="studio-mono">CPC ${hover.demand.cpc_used_for_commercial_value.toFixed(2)} · ${Math.round(hover.demand.monthly_commercial_search_value).toLocaleString("en-US")}/mo</p>
          <p className="studio-mono">Top-5 avg {hover.supply.top5_avg_reviews.toFixed(0)} reviews · Mismatch {hover.mismatch_score.toFixed(0)}</p>
        </div>
      ) : (
        <p className="studio-muted mt-2 text-xs">Hover a point for category detail. Click to open the matching row.</p>
      )}
      <div className="studio-muted mt-2 flex flex-wrap gap-3 text-xs">
        {MONETIZATION_PLAYS.map((play) => (
          <span key={play} className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: PLAY_COLORS[play] }} />
            {play}
          </span>
        ))}
      </div>
    </div>
  );
}

function ParetoChart({
  categories,
  selectedCategory,
  onSelectCategory,
}: {
  categories: EnrichedDemandRadarCategory[];
  selectedCategory: string | null;
  onSelectCategory: (category: string) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const ranked = [...categories].sort(
    (a, b) => b.demand.monthly_commercial_search_value - a.demand.monthly_commercial_search_value,
  );
  const top = ranked.slice(0, 12);
  const total = ranked.reduce((sum, row) => sum + row.demand.monthly_commercial_search_value, 0) || 1;
  let running = 0;
  const points = top.map((row) => {
    running += row.demand.monthly_commercial_search_value;
    return { row, cumulative: (running / total) * 100 };
  });
  const width = 560;
  const height = 340;
  const pad = { l: 48, r: 36, t: 18, b: 42 };
  const maxY = Math.max(1, ...top.map((row) => row.demand.monthly_commercial_search_value));
  const barW = top.length ? (width - pad.l - pad.r) / top.length : 0;
  const y = (value: number) => height - pad.b - (value / maxY) * (height - pad.t - pad.b);
  const yPct = (value: number) => height - pad.b - (value / 100) * (height - pad.t - pad.b);
  const line = points
    .map((point, index) => `${pad.l + index * barW + barW / 2},${yPct(point.cumulative)}`)
    .join(" ");

  return (
    <div className="studio-panel relative p-4">
      <p className="studio-kicker">Pareto of commercial demand</p>
      <h2 className="mt-1 font-serif text-2xl" style={{ color: "var(--studio-ink)" }}>Where search dollars concentrate</h2>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full">
        <line x1={pad.l} y1={height - pad.b} x2={width - pad.r} y2={height - pad.b} stroke={CHART_LINE} />
        <line x1={pad.l} y1={pad.t} x2={pad.l} y2={height - pad.b} stroke={CHART_LINE} />
        {points.map((point, index) => {
          const x = pad.l + index * barW + 6;
          const barHeight = height - pad.b - y(point.row.demand.monthly_commercial_search_value);
          const active = hover === point.row.category || selectedCategory === point.row.category;
          return (
            <g
              key={point.row.category}
              onMouseEnter={() => setHover(point.row.category)}
              onMouseLeave={() => setHover(null)}
            >
              <rect
                data-testid="demand-radar-pareto-bar"
                data-category={point.row.category}
                x={x}
                y={y(point.row.demand.monthly_commercial_search_value)}
                width={Math.max(8, barW - 12)}
                height={Math.max(0, barHeight)}
                fill={PLAY_COLORS[point.row.monetizationPlay]}
                opacity={active ? 1 : 0.82}
                stroke={active ? CHART_TEAL : "transparent"}
                strokeWidth={active ? 1.5 : 0}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${point.row.category} Pareto bar`}
                onClick={() => onSelectCategory(point.row.category)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectCategory(point.row.category);
                  }
                }}
              />
              <text
                x={x + Math.max(8, barW - 12) / 2}
                y={height - pad.b + 16}
                fill={CHART_MUTED}
                fontSize="10"
                textAnchor="middle"
              >
                {index + 1}
              </text>
            </g>
          );
        })}
        {line ? <polyline fill="none" stroke="#c5a059" strokeWidth="2" points={line} /> : null}
        {points.map((point, index) => (
          <circle
            key={`${point.row.category}-dot`}
            cx={pad.l + index * barW + barW / 2}
            cy={yPct(point.cumulative)}
            r={3}
            fill="#c5a059"
          />
        ))}
      </svg>
      {hover ? (
        <div
          className="pointer-events-none absolute right-4 top-16 rounded-xl border p-3 text-xs shadow-xl"
          style={{
            borderColor: "var(--studio-line)",
            background: "#ffffff",
            color: "var(--studio-ink)",
          }}
        >
          {(() => {
            const point = points.find((item) => item.row.category === hover);
            if (!point) return null;
            return (
              <>
                <p className="font-medium">{point.row.category}</p>
                <p className="studio-mono mt-1">${Math.round(point.row.demand.monthly_commercial_search_value).toLocaleString("en-US")}/mo</p>
                <p className="studio-mono" style={{ color: "var(--studio-gold)" }}>{point.cumulative.toFixed(1)}% cumulative</p>
              </>
            );
          })()}
        </div>
      ) : (
        <p className="studio-muted mt-2 text-xs">Bars are ranked 1 to 12. Hover for the category name. Click a bar to open that row.</p>
      )}
    </div>
  );
}

function Stat({
  id,
  label,
  value,
  hint,
  provenance,
  active,
  onClick,
}: {
  id: DemandRadarKpiId;
  label: string;
  value: string;
  hint: string;
  provenance: (typeof STUDIO_PROVENANCE)[keyof typeof STUDIO_PROVENANCE];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`studio-panel studio-kpi-tile p-4 text-left ${
        active ? "studio-kpi-tile-active" : ""
      }`}
      data-testid={`demand-radar-kpi-${id}`}
      data-active={active ? "true" : "false"}
      aria-pressed={active}
      onClick={onClick}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="studio-kicker">{label}</p>
        <ProvenancePill tag={provenance} />
      </div>
      <p className="studio-metric mt-2 text-2xl font-semibold">{value}</p>
      <p className="studio-muted mt-2 text-xs">{hint}</p>
    </button>
  );
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

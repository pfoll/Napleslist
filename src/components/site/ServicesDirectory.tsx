"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { VendorCard } from "@/components/site/VendorCard";
import { categoryToSlug } from "@/lib/category-slug";
import { searchVendors, SERVICES_SEARCH_PLACEHOLDER } from "@/lib/search";
import { FEATURED_VENDOR_CATEGORIES, type Vendor } from "@/lib/types";
import type { PublicVendor } from "@/lib/vendor-sanitize";

type SortKey = "preferred" | "name" | "category";

export function ServicesDirectory({
  vendors,
  initialQuery = "",
}: {
  vendors: Array<Vendor | PublicVendor>;
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string>("All");
  const [preferredOnly, setPreferredOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>("preferred");

  const categories = useMemo(() => {
    const extras = vendors
      .map((vendor) => vendor.category)
      .filter((item) => !FEATURED_VENDOR_CATEGORIES.includes(item as (typeof FEATURED_VENDOR_CATEGORIES)[number]));
    return ["All", ...FEATURED_VENDOR_CATEGORIES, ...new Set(extras)];
  }, [vendors]);

  const filtered = useMemo(() => {
    const scoped = vendors.filter((vendor) => {
      if (category !== "All" && vendor.category !== category) return false;
      if (preferredOnly && vendor.listingTier === "basic") return false;
      return true;
    });
    const next = searchVendors(scoped as Vendor[], query);
    next.sort((a, b) => {
      if (sort === "name") return a.displayName.localeCompare(b.displayName);
      if (sort === "category") return a.category.localeCompare(b.category);
      const rank = { anchor: 0, preferred: 1, basic: 2 };
      return rank[a.listingTier] - rank[b.listingTier] || a.displayName.localeCompare(b.displayName);
    });
    return next;
  }, [vendors, query, category, preferredOnly, sort]);

  const anchors = filtered.filter((vendor) => vendor.listingTier === "anchor");
  const preferred = filtered.filter((vendor) => vendor.listingTier === "preferred");
  const basic = filtered.filter((vendor) => vendor.listingTier === "basic");
  const hasFeatured = anchors.length > 0 || preferred.length > 0;
  const filtersActive = Boolean(query.trim()) || category !== "All" || preferredOnly;

  function clearFilters() {
    setQuery("");
    setCategory("All");
    setPreferredOnly(false);
    setSort("preferred");
  }

  return (
    <div>
      <div className="card grid gap-4 p-5 md:grid-cols-[1fr_auto_auto]">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={SERVICES_SEARCH_PLACEHOLDER}
          className="min-h-12 rounded-full border border-[var(--border)] px-5"
        />
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={preferredOnly}
            onChange={(event) => setPreferredOnly(event.target.checked)}
          />
          Featured memberships only
        </label>
        <label className="flex min-h-12 items-center gap-2 text-sm font-medium">
          <span className="sr-only">Sort vendors</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            aria-label="Sort vendors"
            className="min-h-12 rounded-full border border-[var(--border)] px-4"
          >
            <option value="preferred">Preferred first</option>
            <option value="name">Name</option>
            <option value="category">Category</option>
          </select>
        </label>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {categories.map((item) =>
          item === "All" ? (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${category === item ? "bg-[var(--teal)] text-white" : "border border-[var(--border)] bg-[var(--ivory)]"}`}
            >
              {item}
            </button>
          ) : (
            <Link
              key={item}
              href={`/services/category/${categoryToSlug(item)}`}
              className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium no-underline ${category === item ? "bg-[var(--teal)] text-white" : "border border-[var(--border)] bg-[var(--ivory)]"}`}
            >
              {item}
            </Link>
          ),
        )}
      </div>
      <p className="mt-4 text-sm text-[var(--muted)]">
        {filtered.length} {filtered.length === 1 ? "vendor" : "vendors"}
      </p>
      <div className="mt-6 space-y-8">
        {anchors.length ? (
          <section>
            <p className="eyebrow">Pinned first</p>
            <h2 className="mt-2 font-serif text-3xl">
              {category !== "All" ? (
                <Link href={`/services/category/${categoryToSlug(category)}`} className="no-underline">
                  {category} Category Anchors
                </Link>
              ) : (
                "Category Anchors"
              )}
            </h2>
            <div className="mt-4 grid gap-5">{anchors.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} />)}</div>
          </section>
        ) : null}
        {preferred.length ? (
          <section>
            <p className="eyebrow">Capped at three per trade</p>
            <h2 className="mt-2 font-serif text-3xl">Preferred Vendors</h2>
            <div className="mt-4 grid gap-5">{preferred.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} />)}</div>
          </section>
        ) : null}
        {basic.length && hasFeatured ? (
          <section>
            <p className="eyebrow">Public listings</p>
            <h2 className="mt-2 font-serif text-3xl">The rest of the list</h2>
            <div className="mt-4 grid gap-5">{basic.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} />)}</div>
          </section>
        ) : null}
        {basic.length && !hasFeatured ? (
          <section>
            <p className="eyebrow">Public listings</p>
            <h2 className="mt-2 font-serif text-3xl">Listed Vendors</h2>
            <div className="mt-4 grid gap-5">{basic.map((vendor) => <VendorCard key={vendor.id} vendor={vendor} />)}</div>
          </section>
        ) : null}
        {filtered.length === 0 ? (
          <section className="rounded-[1.35rem] border border-[var(--border)] bg-[#fbf9f5] p-8 text-center">
            <h2 className="font-serif text-3xl text-[var(--ink)]">No vendors matched</h2>
            <p className="mx-auto mt-3 max-w-md text-[var(--muted)]">
              {preferredOnly
                ? "No featured memberships are live for this filter yet. Clear filters to browse the public list."
                : "Try a different trade, neighborhood, or clear your search to see the full Naples directory."}
            </p>
            {filtersActive ? (
              <button type="button" className="btn btn-teal mt-6" onClick={clearFilters}>
                Clear filters
              </button>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}

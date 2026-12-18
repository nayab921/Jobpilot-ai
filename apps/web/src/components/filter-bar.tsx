"use client";

import clsx from "clsx";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { AGE_OPTIONS, DEFAULT_FILTERS, filtersToSearch } from "@/lib/filters";
import { ELIGIBILITY_INFO, FIELD_LABELS, LEVEL_LABELS } from "@/lib/format";
import { ELIGIBILITY, FIELDS, LEVELS, type Filters } from "@/lib/types";

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        "rounded-full border px-3 py-1 text-[13px] font-medium",
        on
          ? "border-green bg-green text-white dark:text-paper"
          : "border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-[12.5px] font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

export function FilterBar({ filters, canSortByMatch }: { filters: Filters; canSortByMatch: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.query);
  const [open, setOpen] = useState(false);
  const first = useRef(true);

  function apply(next: Partial<Filters>) {
    const merged = { ...filters, ...next, view: "new" as const };
    startTransition(() => router.push(`/${filtersToSearch(merged)}`, { scroll: false }));
  }

  // Search as you type, after a short pause.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if (query.trim() !== filters.query) apply({ query: query.trim() });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const activeCount =
    filters.fields.length +
    (filters.levels.join() !== DEFAULT_FILTERS.levels.join() ? 1 : 0) +
    (filters.eligibility.join() !== DEFAULT_FILTERS.eligibility.join() ? 1 : 0) +
    (filters.maxAgeDays !== DEFAULT_FILTERS.maxAgeDays ? 1 : 0);

  return (
    <div className={clsx("flex flex-col gap-3 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full">
          <span className="sr-only">Search jobs</span>
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, company or skill"
            maxLength={80}
            className="h-10 w-full rounded-lg border border-line bg-surface pr-3 pl-9 text-[14px] placeholder:text-muted focus:border-green focus:outline-none"
          />
        </label>
        <label className="flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[14px]">
          <span className="sr-only">Posted within</span>
          <select
            value={filters.maxAgeDays}
            onChange={(e) => apply({ maxAgeDays: Number(e.target.value) })}
            className="bg-transparent font-medium focus:outline-none"
          >
            {AGE_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d === 1 ? "Last 24 hours" : `Last ${d} days`}
              </option>
            ))}
          </select>
        </label>
        {canSortByMatch ? (
          <div role="group" aria-label="Sort" className="flex h-10 rounded-lg border border-line bg-surface p-0.5 text-[13.5px]">
            {(["newest", "match"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={filters.sort === s}
                onClick={() => apply({ sort: s })}
                className={clsx(
                  "rounded-md px-3 font-medium",
                  filters.sort === s ? "bg-green-wash text-green-strong" : "text-ink-soft hover:text-ink",
                )}
              >
                {s === "newest" ? "Newest" : "Best match"}
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="filter-panel"
          className={clsx(
            "inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-[14px] font-medium",
            open ? "border-green text-green-strong" : "border-line bg-surface text-ink-soft hover:text-ink",
          )}
        >
          <SlidersHorizontal size={16} />
          Filters
          {activeCount ? (
            <span className="rounded-full bg-green px-1.5 text-[11.5px] text-white dark:text-paper">{activeCount}</span>
          ) : null}
        </button>
      </div>

      {/* Fields are the filter used most, so they stay visible. */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&>*]:shrink-0 [&>*]:whitespace-nowrap" role="group" aria-label="Fields">
        <Chip on={filters.fields.length === 0} onClick={() => apply({ fields: [] })}>
          All fields
        </Chip>
        {FIELDS.filter((f) => f !== "general").map((f) => (
          <Chip key={f} on={filters.fields.includes(f)} onClick={() => apply({ fields: toggle(filters.fields, f) })}>
            {FIELD_LABELS[f]}
          </Chip>
        ))}
      </div>

      {open ? (
        <div id="filter-panel" className="grid gap-5 rounded-xl border border-line bg-surface p-4 md:grid-cols-2">
          <Group label="Experience level">
            {LEVELS.map((l) => (
              <Chip key={l} on={filters.levels.includes(l)} onClick={() => apply({ levels: toggle(filters.levels, l) })}>
                {LEVEL_LABELS[l]}
              </Chip>
            ))}
          </Group>
          <Group label="Who can apply">
            {ELIGIBILITY.map((e) => (
              <Chip
                key={e}
                on={filters.eligibility.includes(e)}
                onClick={() => apply({ eligibility: toggle(filters.eligibility, e) })}
              >
                {ELIGIBILITY_INFO[e].label}
              </Chip>
            ))}
          </Group>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                startTransition(() => router.push("/", { scroll: false }));
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
            >
              <X size={14} /> Reset all filters
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

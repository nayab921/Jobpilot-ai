"use client";

import clsx from "clsx";
import { ExternalLink } from "lucide-react";
import { useState } from "react";

import { FIELD_LABELS, LEVEL_LABELS } from "@/lib/format";
import { FIELD_KEYWORDS, googleJobsUrl, linkedInSearchUrl, type PostedWithin } from "@/lib/search-links";
import { FIELDS, type Field, type Level } from "@/lib/types";

const LEVEL_CHOICES: Level[] = ["intern", "entry", "mid"];
const WITHIN: { value: PostedWithin; label: string }[] = [
  { value: "day", label: "Past 24 hours" },
  { value: "week", label: "Past week" },
  { value: "month", label: "Past month" },
];

export function LinksBuilder() {
  const [fields, setFields] = useState<Field[]>(["frontend", "ai_ml", "fullstack"]);
  const [levels, setLevels] = useState<Level[]>(["intern", "entry"]);
  const [within, setWithin] = useState<PostedWithin>("day");
  const [extra, setExtra] = useState("");

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const chip = (on: boolean) =>
    clsx(
      "rounded-full border px-3 py-1 text-[13px] font-medium",
      on ? "border-green bg-green text-white dark:text-paper" : "border-line bg-surface text-ink-soft hover:text-ink",
    );

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-6 rounded-xl border border-line bg-surface p-5 md:grid-cols-2">
        <fieldset className="md:col-span-2">
          <legend className="mb-2 text-[13px] font-medium text-muted">Fields</legend>
          <div className="flex flex-wrap gap-1.5">
            {FIELDS.map((f) => (
              <button key={f} type="button" aria-pressed={fields.includes(f)} className={chip(fields.includes(f))}
                onClick={() => setFields(toggle(fields, f))}>
                {FIELD_LABELS[f]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-muted">LinkedIn experience level</legend>
          <div className="flex flex-wrap gap-1.5">
            {LEVEL_CHOICES.map((l) => (
              <button key={l} type="button" aria-pressed={levels.includes(l)} className={chip(levels.includes(l))}
                onClick={() => setLevels(toggle(levels, l))}>
                {LEVEL_LABELS[l]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-[13px] font-medium text-muted">Posted</legend>
          <div className="flex flex-wrap gap-1.5">
            {WITHIN.map((w) => (
              <button key={w.value} type="button" aria-pressed={within === w.value} className={chip(within === w.value)}
                onClick={() => setWithin(w.value)}>
                {w.label}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-2 md:col-span-2">
          <span className="text-[13px] font-medium text-muted">Extra keyword (optional)</span>
          <input
            value={extra}
            onChange={(e) => setExtra(e.target.value.slice(0, 40))}
            placeholder="e.g. React, Python, Next.js"
            className="h-10 max-w-md rounded-lg border border-line bg-paper px-3 text-[14px] focus:border-green focus:outline-none"
          />
        </label>
      </div>

      {fields.length ? (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {fields.map((f) => {
            const keywords = `${extra.trim()} ${FIELD_KEYWORDS[f]}`.trim();
            return (
              <li key={f} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-[16px] font-semibold">{FIELD_LABELS[f]}</p>
                  <p className="text-[13px] text-muted">Searches for “{keywords}”, remote, worldwide, newest first</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={linkedInSearchUrl({ keywords, levels, postedWithin: within })} target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-green px-3 text-[13.5px] font-semibold text-white hover:bg-green-strong dark:text-paper">
                    Open on LinkedIn <ExternalLink size={14} aria-hidden="true" />
                  </a>
                  <a href={googleJobsUrl(keywords)} target="_blank" rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13.5px] font-medium text-ink-soft hover:text-ink">
                    Google Jobs <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-ink-soft">Choose at least one field to build search links.</p>
      )}
    </div>
  );
}

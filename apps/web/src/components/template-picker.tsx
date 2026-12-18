"use client";

import clsx from "clsx";

import { TEMPLATES, type CvTemplate } from "@/lib/cv-schema";

const LABELS: Record<CvTemplate, { name: string; note: string }> = {
  classic: { name: "Classic", note: "LaTeX style, centred" },
  modern: { name: "Modern", note: "Clean sans-serif, green" },
  compact: { name: "Compact", note: "Fits more on one page" },
};

/** Three free CV looks. The content and section order stay the same; only the design changes. */
export function TemplatePicker({ value, onChange }: { value: CvTemplate; onChange: (t: CvTemplate) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-[12.5px] font-medium text-ink-soft">CV design</legend>
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <label key={t}
            className={clsx(
              "flex cursor-pointer flex-col rounded-lg border px-3 py-2 text-[13.5px]",
              value === t ? "border-green bg-green-wash text-green-strong" : "border-line text-ink-soft hover:border-line-strong",
            )}>
            <input type="radio" name="cv-template" value={t} checked={value === t} onChange={() => onChange(t)} className="sr-only" />
            <span className="font-semibold">{LABELS[t].name}</span>
            <span className="text-[12px] text-muted">{LABELS[t].note}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

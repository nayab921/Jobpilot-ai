import clsx from "clsx";
import { Bookmark } from "lucide-react";
import Link from "next/link";

import { CompanyLogo } from "@/components/company-logo";
import { EligibilityBadge } from "@/components/eligibility-badge";
import { FIELD_LABELS, LEVEL_LABELS, exactDate, isFresh, sourceLabel, timeAgo } from "@/lib/format";
import type { ScoredJob } from "@/lib/data";
import type { Match } from "@/lib/match";

export const SCORE_TONE: Record<Match["label"], string> = {
  "Strong match": "bg-green text-white dark:text-paper",
  "Good match": "bg-green-wash text-green-strong",
  "Fair match": "bg-amber-wash text-amber",
  "Low match": "bg-sunken text-muted",
};

export function JobRow({ job, href, selected }: { job: ScoredJob; href: string; selected: boolean }) {
  const matched = new Set(job.match?.matched ?? []);
  const fresh = isFresh(job.posted_at);
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        aria-current={selected ? "true" : undefined}
        className={clsx(
          "group relative flex gap-3.5 border-b border-line px-5 py-4 sm:px-6",
          selected ? "bg-green-wash/60" : "hover:bg-sunken/70",
        )}
      >
        {selected ? <span className="absolute inset-y-0 left-0 w-[3px] bg-green" aria-hidden="true" /> : null}
        <CompanyLogo name={job.company} src={job.company_logo} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-[16.5px] leading-snug font-semibold tracking-[-0.005em] text-ink">
              {job.title}
            </h3>
            <div className="flex shrink-0 flex-col items-end gap-1">
            {job.match ? (
              <span
                title={`${job.match.label}: ${job.match.score} out of 100`}
                className={clsx("rounded-md px-1.5 py-0.5 text-[12.5px] font-semibold tabular-nums", SCORE_TONE[job.match.label])}
              >
                {job.match.score}% match
              </span>
            ) : null}
            <time
              dateTime={job.posted_at}
              title={`Posted ${exactDate(job.posted_at)}`}
              className={clsx(
                "text-[12.5px] tabular-nums",
                fresh ? "font-medium text-green-strong" : "text-muted",
              )}
            >
              {timeAgo(job.posted_at)}
            </time>
            </div>
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13.5px] text-ink-soft">
            <span className="font-medium">{job.company}</span>
            <span className="text-muted">{LEVEL_LABELS[job.seniority]}</span>
            {job.status === "saved" ? (
              <span className="inline-flex items-center gap-1 text-green-strong">
                <Bookmark size={12} fill="currentColor" /> Saved
              </span>
            ) : null}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <EligibilityBadge value={job.eligibility} />
            {job.fields
              .filter((f) => f !== "general")
              .map((f) => (
                <span key={f} className="rounded-full border border-line px-2 py-0.5 text-[12px] text-ink-soft">
                  {FIELD_LABELS[f]}
                </span>
              ))}
            {[...job.skills]
              .sort((a, b) => Number(matched.has(b)) - Number(matched.has(a)))
              .slice(0, 5)
              .map((s) => (
                <span
                  key={s}
                  className={clsx("px-1 text-[12px]", matched.has(s) ? "font-medium text-green-strong" : "text-muted")}
                >
                  {matched.has(s) ? "✓ " : ""}
                  {s}
                </span>
              ))}
            <span className="ml-auto text-[12px] text-muted">via {sourceLabel(job.source)}</span>
          </div>
        </div>
      </Link>
    </li>
  );
}

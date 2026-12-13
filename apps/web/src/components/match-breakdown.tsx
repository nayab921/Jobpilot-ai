import clsx from "clsx";

import { SCORE_TONE } from "@/components/job-row";
import type { Match } from "@/lib/match";

/** Why a job scored what it did: one bar per part, then matched and missing skills. */
export function MatchBreakdown({ match }: { match: Match }) {
  return (
    <section aria-labelledby="match-title" className="rounded-xl border border-line bg-paper p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="match-title" className="font-display text-[17px] font-semibold">
          {match.label}
        </h3>
        <span className={clsx("rounded-md px-2 py-0.5 text-[15px] font-semibold tabular-nums", SCORE_TONE[match.label])}>
          {match.score}/100
        </span>
      </div>
      <dl className="mt-4 flex flex-col gap-2.5">
        {match.parts.map((p) => (
          <div key={p.key} className="grid grid-cols-[84px_1fr_auto] items-center gap-3 text-[13px]">
            <dt className="text-ink-soft">{p.label}</dt>
            <dd className="flex flex-col gap-1">
              <span className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                <span className="block h-full rounded-full bg-green" style={{ width: `${(p.points / p.max) * 100}%` }} />
              </span>
              <span className="text-[12px] text-muted">{p.note}</span>
            </dd>
            <dd className="w-12 text-right tabular-nums text-ink-soft">
              {p.points}/{p.max}
            </dd>
          </div>
        ))}
      </dl>
      {match.matched.length || match.missing.length ? (
        <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[12.5px] font-medium text-muted">You have</p>
            <p className="text-[13.5px] text-green-strong">{match.matched.join(", ") || "None of the listed skills yet"}</p>
          </div>
          <div>
            <p className="mb-1.5 text-[12.5px] font-medium text-muted">Worth learning or mentioning</p>
            <p className="text-[13.5px] text-ink-soft">{match.missing.join(", ") || "Nothing missing"}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

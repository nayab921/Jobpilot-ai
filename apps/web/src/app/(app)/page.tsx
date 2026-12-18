import clsx from "clsx";
import { Inbox, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { ELIGIBILITY_BAR_COLOR } from "@/components/eligibility-badge";
import { FilterBar } from "@/components/filter-bar";
import { JobDetail } from "@/components/job-detail";
import { JobRow } from "@/components/job-row";
import { getJobs, type JobsResult } from "@/lib/data";
import { filtersToSearch, parseFilters } from "@/lib/filters";
import { hasProfile } from "@/lib/match";
import { ELIGIBILITY_INFO, exactDate, timeAgo } from "@/lib/format";
import { ELIGIBILITY, type Filters, type Job } from "@/lib/types";

/** The page's one visual signature: who can apply, as a single proportional ribbon. */
function EligibilityRibbon({ jobs }: { jobs: Job[] }) {
  const total = jobs.length;
  if (!total) return null;
  const parts = ELIGIBILITY.map((e) => ({ e, n: jobs.filter((j) => j.eligibility === e).length })).filter((p) => p.n);
  return (
    <figure className="mt-5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-sunken" role="img" aria-label="Jobs by who can apply">
        {parts.map(({ e, n }) => (
          <span key={e} className={ELIGIBILITY_BAR_COLOR[e]} style={{ width: `${(n / total) * 100}%` }} />
        ))}
      </div>
      <figcaption className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-soft">
        {parts.map(({ e, n }) => (
          <span key={e} className="inline-flex items-center gap-1.5">
            <span className={clsx("h-2 w-2 rounded-full", ELIGIBILITY_BAR_COLOR[e])} aria-hidden="true" />
            <span className="tabular-nums font-medium text-ink">{n}</span> {ELIGIBILITY_INFO[e].label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

function Headline({ result, filters }: { result: JobsResult; filters: Filters }) {
  const n = result.jobs.length;
  const title =
    filters.view === "saved"
      ? `${n} saved ${n === 1 ? "job" : "jobs"}`
      : filters.view === "hidden"
        ? `${n} hidden ${n === 1 ? "job" : "jobs"}`
        : `${n} remote ${n === 1 ? "role" : "roles"} you can apply to from Pakistan`;

  let note: string;
  if (result.demo) {
    note =
      result.demoSource === "snapshot"
        ? "Demo mode: real jobs from the worker's last local run. Connect Supabase to refresh them twice a day."
        : "Demo mode: fictional sample jobs. Run the worker to load real ones.";
  } else if (result.lastRun?.finished_at) {
    const sources = Object.keys(result.lastRun.source_counts ?? {}).length;
    note = `Collected from ${sources} public job boards. Last updated ${timeAgo(result.lastRun.finished_at)}, on ${exactDate(result.lastRun.finished_at)}.`;
  } else {
    note = "No jobs collected yet. Run the “Collect jobs” workflow on GitHub to fill the list.";
  }

  return (
    <div>
      <h1 className="max-w-[22ch] font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] text-balance sm:text-[28px]">
        {title}
      </h1>
      <p className="mt-3 max-w-[70ch] text-[14px] text-muted">{note}</p>
      {filters.view === "new" ? <EligibilityRibbon jobs={result.jobs} /> : null}
      {result.error ? (
        <p role="alert" className="mt-4 rounded-lg bg-rose-wash px-3 py-2 text-[13.5px] text-rose">
          Couldn&apos;t load jobs: {result.error}. Sign out and in again; if it continues, check the database setup.
        </p>
      ) : null}
    </div>
  );
}

function EmptyState({ filters }: { filters: Filters }) {
  const text =
    filters.view === "saved"
      ? "Save a job to keep it here. Saved jobs stay even after they drop out of the newest list."
      : filters.view === "hidden"
        ? "Jobs you hide disappear from the main list and wait here, in case you change your mind."
        : "No jobs match these filters. Try more fields, a longer time window, or more experience levels.";
  return (
    <div className="flex flex-col items-start gap-3 px-6 py-14">
      <Inbox size={28} className="text-muted" />
      <p className="max-w-[48ch] text-ink-soft">{text}</p>
      {filters.view === "new" ? (
        <Link href="/" className="text-[14px] font-medium text-green-strong">
          Reset filters
        </Link>
      ) : null}
    </div>
  );
}

async function JobsScreen({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const selected = typeof params.job === "string" ? params.job : null;
  const result = await getJobs(filters);
  const closeHref = `/${filtersToSearch(filters)}`;

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <section
        aria-label="Job list"
        className={clsx("min-w-0 flex-1 lg:max-w-[720px] lg:border-r lg:border-line", selected && "hidden lg:block")}
      >
        <div className="flex flex-col gap-6 border-b border-line px-5 pt-8 pb-6 sm:px-6">
          <Headline result={result} filters={filters} />
          {filters.view === "new" && !hasProfile(result.profile) ? (
            <Link
              href="/profile"
              className="flex items-center gap-3 rounded-xl border border-green/40 bg-green-wash/60 px-4 py-3 text-[14px] text-ink-soft hover:border-green"
            >
              <UserRound size={18} className="shrink-0 text-green" />
              <span>
                <span className="font-medium text-ink">Add your skills</span> to see a match score on every job and sort by
                best match.
              </span>
            </Link>
          ) : null}
          {filters.view === "new" ? (
            <FilterBar key={closeHref} filters={filters} canSortByMatch={hasProfile(result.profile)} />
          ) : null}
        </div>
        {result.jobs.length ? (
          <ul>
            {result.jobs.map((job) => (
              <JobRow
                key={job.id}
                job={job}
                selected={job.id === selected}
                href={`/${filtersToSearch(filters, { job: job.id })}`}
              />
            ))}
          </ul>
        ) : (
          <EmptyState filters={filters} />
        )}
      </section>

      <section
        aria-label="Job details"
        className={clsx(
          "min-w-0 flex-1 bg-surface lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto",
          !selected && "hidden lg:flex lg:items-center lg:justify-center",
        )}
      >
        {selected ? (
          <Suspense key={selected} fallback={<p className="p-8 text-muted">Opening the job…</p>}>
            <JobDetail id={selected} closeHref={closeHref} />
          </Suspense>
        ) : (
          <p className="max-w-[34ch] px-8 text-center text-[14.5px] text-muted">
            Pick a job to read the full posting, check who can apply, and save it for later.
          </p>
        )}
      </section>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="lg:max-w-[720px]" aria-busy="true" aria-label="Loading jobs">
      <div className="border-b border-line px-6 pt-8 pb-6">
        <div className="h-9 w-3/4 animate-pulse rounded-md bg-sunken" />
        <div className="mt-3 h-4 w-1/2 animate-pulse rounded bg-sunken" />
        <div className="mt-6 h-2.5 w-full animate-pulse rounded-full bg-sunken" />
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex gap-3.5 border-b border-line px-6 py-4">
          <div className="h-10 w-10 animate-pulse rounded-lg bg-sunken" />
          <div className="flex-1">
            <div className="h-4 w-2/3 animate-pulse rounded bg-sunken" />
            <div className="mt-2 h-3 w-1/3 animate-pulse rounded bg-sunken" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function JobsPage(props: PageProps<"/">) {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <JobsScreen searchParams={props.searchParams} />
    </Suspense>
  );
}

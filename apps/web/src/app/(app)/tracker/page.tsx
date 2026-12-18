import clsx from "clsx";
import { CalendarClock, CheckCircle2, KanbanSquare, MessageSquareText, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CompanyLogo } from "@/components/company-logo";
import { getApplications, getProfile, getMasterCv } from "@/lib/data";
import { FIELD_LABELS } from "@/lib/format";
import {
  STAGES,
  STAGE_LABELS,
  daysSince,
  followUpDue,
  followUpEmail,
  formatPk,
  toPkInput,
  todayPk,
  weeklySummary,
  type AppEvent,
  type Application,
  type Stage,
} from "@/lib/tracker";

import { DetailsForm, FollowUpActions, StageSelect } from "./tracker-tools";

export const metadata: Metadata = { title: "Applications" };


function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function Timeline({ events }: { events: AppEvent[] }) {
  if (!events.length) return null;
  return (
    <ol className="flex flex-col gap-1 border-l border-line pl-3 text-[12.5px] text-ink-soft">
      {events.map((e) => (
        <li key={`${e.to_status}-${e.at}`}>
          <span className="font-medium text-ink">{STAGE_LABELS[e.to_status as Stage] ?? e.to_status}</span>{" "}
          <span className="text-muted">{formatPk(e.at)}</span>
        </li>
      ))}
    </ol>
  );
}

const STAGE_PILL: Record<Stage, string> = {
  saved: "bg-sunken text-ink-soft",
  applied: "bg-sky-wash text-sky",
  interview: "bg-green-wash text-green-strong",
  offer: "bg-green text-white dark:text-paper",
  rejected: "bg-rose-wash text-rose",
};

function NextStep({ app, today, now }: { app: Application; today: string; now: Date }) {
  const upcoming = app.interview_at && new Date(app.interview_at).getTime() > now.getTime();
  if (upcoming) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-green-strong">
        <CalendarClock size={14} /> Interview {formatPk(app.interview_at as string)}
      </span>
    );
  }
  if (app.status === "applied" && app.follow_up_on) {
    return followUpDue(app, today) ? (
      <span className="font-medium text-amber">Follow-up due</span>
    ) : (
      <span className="text-muted">Follow up {formatPk(`${app.follow_up_on}T12:00:00+05:00`, false)}</span>
    );
  }
  if (app.status === "saved") return <span className="text-muted">Ready to apply</span>;
  return <span className="text-muted">—</span>;
}

function Row(props: { app: Application; events: AppEvent[]; today: string; now: Date; highlight: boolean }) {
  const { app, events, today, now, highlight } = props;
  const { job } = app;
  const sinceApplied = daysSince(app.applied_at, now);

  return (
    <li id={`app-${job.id}`} className={clsx("border-b border-line last:border-b-0", highlight ? "bg-green-wash/40" : "")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,2.2fr)_150px_120px_minmax(0,1.3fr)_170px]">
        <div className="flex min-w-0 items-center gap-3">
          <CompanyLogo name={job.company} src={job.company_logo} size={34} />
          <div className="min-w-0">
            <Link href={`/?job=${job.id}`} className="block truncate text-[14px] font-semibold hover:text-green-strong">{job.title}</Link>
            <p className="truncate text-[12.5px] text-ink-soft">{job.company}</p>
          </div>
        </div>
        <div className="md:order-none">
          <StageSelect jobId={job.id} stage={app.status} title={`${job.title} at ${job.company}`} />
        </div>
        <p className="hidden text-[12.5px] text-muted tabular-nums md:block">
          {sinceApplied === null ? "—" : sinceApplied === 0 ? "Today" : `${plural(sinceApplied, "day")} ago`}
        </p>
        <p className="col-span-2 truncate text-[12.5px] md:col-span-1"><NextStep app={app} today={today} now={now} /></p>
        <div className="col-span-2 flex items-center gap-2 md:col-span-1 md:justify-end">
          {app.status === "interview" ? (
            <Link href={`/interview/${job.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-green px-3 text-[12.5px] font-semibold text-white hover:bg-green-strong dark:text-paper">
              <MessageSquareText size={14} /> Prepare
            </Link>
          ) : (
            <Link href={`/apply/${job.id}`} className={clsx(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold",
              app.status === "saved" ? "bg-green text-white hover:bg-green-strong dark:text-paper" : "border border-line text-ink-soft hover:text-ink",
            )}>
              <Send size={13} /> {app.status === "saved" ? "Apply" : "Pack"}
            </Link>
          )}
        </div>
      </div>
      <details className="group px-4 pb-3">
        <summary className="w-fit cursor-pointer text-[12px] font-medium text-muted hover:text-ink">Notes, dates and history</summary>
        <div className="mt-3 grid gap-5 md:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <DetailsForm
            jobId={job.id}
            note={app.note ?? ""}
            interviewAt={toPkInput(app.interview_at)}
            followUpOn={app.follow_up_on ?? ""}
            showFollowUp={app.status === "applied"}
          />
          <Timeline events={events} />
        </div>
      </details>
    </li>
  );
}

async function Tracker({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const justApplied = typeof params.applied === "string" ? params.applied : null;
  const tab: Stage | "all" = STAGES.includes(params.stage as Stage) ? (params.stage as Stage) : "all";
  const [{ apps, events }, profile, cv] = await Promise.all([getApplications(), getProfile(), getMasterCv()]);
  const now = new Date();
  const today = todayPk(now);
  const summary = weeklySummary(apps, events, now);
  const due = apps.filter((a) => followUpDue(a, today));
  const name = cv?.contact.name || profile?.full_name || "";
  const eventsByJob = Map.groupBy(
    [...events].sort((a, b) => a.at.localeCompare(b.at)),
    (e) => e.job_id,
  );
  const applied = justApplied ? apps.find((a) => a.job.id === justApplied) : undefined;
  const ORDER: Record<Stage, number> = { interview: 0, offer: 1, applied: 2, saved: 3, rejected: 4 };
  const shown = (tab === "all" ? [...apps].sort((a, b) => ORDER[a.status] - ORDER[b.status]) : apps.filter((a) => a.status === tab));

  if (!apps.length) {
    return (
      <div className="flex max-w-[60ch] flex-col items-start gap-3 px-5 py-10 sm:px-8">
        <KanbanSquare size={28} className="text-green" />
        <h1 className="font-display text-[24px] sm:text-[27px] font-semibold">Your applications will appear here</h1>
        <p className="text-ink-soft">
          Save a job you like, then choose “Prepare application”. When you&apos;ve applied, mark it and JobPilot tracks it from
          there, with a reminder to follow up after a week.
        </p>
        <Link href="/" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Find jobs</Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 px-5 py-8 sm:px-8">
      <header className="flex flex-col gap-5">
        <h1 className="font-display text-[24px] sm:text-[27px] leading-tight font-semibold tracking-[-0.015em]">Applications</h1>

        {applied ? (
          <p role="status" className="flex max-w-[70ch] items-start gap-2 rounded-lg bg-green-wash px-3.5 py-2.5 text-[14px] text-green-strong">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <span>
              {applied.job.company} is in your tracker.
              {applied.follow_up_on ? ` If they haven't replied by ${formatPk(`${applied.follow_up_on}T12:00:00+05:00`, false)}, you'll see a follow-up reminder here.` : ""}
            </span>
          </p>
        ) : null}

        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Your last 7 days">
          {[
            ["Applied this week", summary.appliedThisWeek],
            ["Replies this week", summary.repliesThisWeek],
            ["Interviews this week", summary.interviewsThisWeek],
            ["Reply rate overall", summary.responseRate === null ? "None yet" : `${summary.responseRate}%`],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse gap-1.5 rounded-xl border border-line bg-surface px-4 py-3.5">
              <dt className="text-[12.5px] text-muted">{label}</dt>
              <dd className="font-display text-[24px] leading-none font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {summary.fieldStats.length > 1 ? (
          <p className="max-w-[80ch] text-[13.5px] text-ink-soft">
            Replies by field:{" "}
            {summary.fieldStats
              .map((f) => `${FIELD_LABELS[f.field]} ${f.replies} of ${f.applied}`)
              .join(", ")}
            . Lean towards the fields that answer most.
          </p>
        ) : null}
      </header>

      {due.length ? (
        <section aria-labelledby="due-title" className="flex max-w-[780px] flex-col gap-3 rounded-xl border border-amber/40 bg-amber-wash p-4 sm:p-5">
          <h2 id="due-title" className="font-display text-[18px] font-semibold text-amber">
            {due.length === 1 ? "1 follow-up is due" : `${due.length} follow-ups are due`}
          </h2>
          <p className="max-w-[70ch] text-[13.5px] text-ink-soft">
            No reply after a week is normal. A short, polite note to the recruiter or hiring manager often gets your application
            read. Send it from your own e-mail or LinkedIn.
          </p>
          <ul className="flex flex-col gap-3">
            {due.map((app) => {
              const mail = followUpEmail(app, name);
              return (
                <li key={app.job.id} className="flex flex-col gap-2.5 rounded-lg bg-surface p-3.5">
                  <p className="text-[14px]">
                    <span className="font-semibold">{app.job.title}</span> at {app.job.company}
                  </p>
                  <details>
                    <summary className="cursor-pointer text-[12.5px] font-medium text-ink-soft">Read the draft e-mail</summary>
                    <div className="mt-2 rounded-lg border border-line bg-paper p-3 text-[13px] whitespace-pre-line text-ink-soft">
                      <p className="mb-2 font-medium text-ink">Subject: {mail.subject}</p>
                      {mail.body}
                    </div>
                  </details>
                  <FollowUpActions jobId={app.job.id} subject={mail.subject} body={mail.body} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section aria-label="Your applications" className="flex flex-col gap-3">
        <nav aria-label="Filter by stage" className="flex gap-1 overflow-x-auto border-b border-line">
          {(["all", ...STAGES] as const).map((s) => {
            const count = s === "all" ? apps.length : apps.filter((a) => a.status === s).length;
            const active = s === tab;
            return (
              <Link key={s} href={s === "all" ? "/tracker" : `/tracker?stage=${s}`} aria-current={active ? "page" : undefined}
                className={clsx(
                  "-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-[13.5px] font-medium whitespace-nowrap",
                  active ? "border-green text-ink" : "border-transparent text-muted hover:text-ink",
                )}>
                {s === "all" ? "All" : STAGE_LABELS[s]}
                <span className={clsx("rounded-full px-1.5 text-[11.5px] tabular-nums", s === "all" ? "bg-sunken text-ink-soft" : STAGE_PILL[s])}>{count}</span>
              </Link>
            );
          })}
        </nav>
        {shown.length ? (
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="hidden grid-cols-[minmax(0,2.2fr)_150px_120px_minmax(0,1.3fr)_170px] gap-x-4 border-b border-line bg-sunken/60 px-4 py-2 text-[11.5px] font-semibold tracking-[0.04em] text-muted uppercase md:grid">
              <span>Job</span><span>Stage</span><span>Applied</span><span>Next step</span><span className="text-right">Action</span>
            </div>
            <ul>
              {shown.map((app) => (
                <Row key={app.job.id} app={app} events={eventsByJob.get(app.job.id) ?? []} today={today} now={now}
                  highlight={app.job.id === justApplied} />
              ))}
            </ul>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-[13.5px] text-muted">
            Nothing in {tab === "all" ? "your tracker" : STAGE_LABELS[tab]} yet.
          </p>
        )}
      </section>
    </div>
  );
}

export default function TrackerPage(props: PageProps<"/tracker">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Loading your applications…</p>}>
      <Tracker searchParams={props.searchParams} />
    </Suspense>
  );
}

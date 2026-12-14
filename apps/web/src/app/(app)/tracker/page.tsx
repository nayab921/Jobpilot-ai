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

const STAGE_DOT: Record<Stage, string> = {
  saved: "bg-line-strong",
  applied: "bg-sky",
  interview: "bg-green",
  offer: "bg-green-strong",
  rejected: "bg-rose",
};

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

function Card(props: { app: Application; events: AppEvent[]; today: string; now: Date; highlight: boolean }) {
  const { app, events, today, now, highlight } = props;
  const { job } = app;
  const due = followUpDue(app, today);
  const sinceApplied = daysSince(app.applied_at, now);
  const upcoming = app.interview_at && new Date(app.interview_at).getTime() > now.getTime();

  return (
    <li
      id={`app-${job.id}`}
      className={clsx(
        "flex flex-col gap-3 rounded-xl border bg-surface p-3.5",
        highlight ? "border-green ring-2 ring-green-wash" : "border-line",
      )}
    >
      <div className="flex gap-3">
        <CompanyLogo name={job.company} src={job.company_logo} size={36} />
        <div className="min-w-0">
          <Link href={`/?job=${job.id}`} className="line-clamp-2 text-[14px] leading-snug font-semibold hover:text-green-strong">
            {job.title}
          </Link>
          <p className="truncate text-[13px] text-ink-soft">{job.company}</p>
        </div>
      </div>

      <div className="flex flex-col gap-1 text-[12.5px]">
        {sinceApplied !== null ? (
          <p className="text-muted">{sinceApplied === 0 ? "Applied today" : `Applied ${plural(sinceApplied, "day")} ago`}</p>
        ) : (
          <p className="text-muted">Not applied yet</p>
        )}
        {upcoming ? (
          <p className="flex items-center gap-1.5 font-medium text-green-strong">
            <CalendarClock size={14} /> Interview {formatPk(app.interview_at as string)}
          </p>
        ) : null}
        {app.status === "applied" && app.follow_up_on ? (
          <p className={due ? "font-medium text-amber" : "text-muted"}>
            {due ? "Follow-up due" : `Follow up on ${formatPk(`${app.follow_up_on}T12:00:00+05:00`, false)}`}
          </p>
        ) : null}
        {app.note ? <p className="line-clamp-2 text-ink-soft">{app.note}</p> : null}
      </div>

      <StageSelect jobId={job.id} stage={app.status} title={`${job.title} at ${job.company}`} />

      {app.status === "interview" ? (
        <Link href={`/interview/${job.id}`}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-green px-3 text-[13px] font-semibold text-white hover:bg-green-strong dark:text-paper">
          <MessageSquareText size={14} /> Prepare for the interview
        </Link>
      ) : null}
      {app.status === "saved" ? (
        <Link href={`/apply/${job.id}`}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-green px-3 text-[13px] font-semibold text-white hover:bg-green-strong dark:text-paper">
          <Send size={14} /> Prepare application
        </Link>
      ) : null}

      <details className="group">
        <summary className="cursor-pointer text-[12.5px] font-medium text-ink-soft hover:text-ink">Notes, dates and history</summary>
        <div className="mt-3 flex flex-col gap-4">
          <DetailsForm
            jobId={job.id}
            note={app.note ?? ""}
            interviewAt={toPkInput(app.interview_at)}
            followUpOn={app.follow_up_on ?? ""}
            showFollowUp={app.status === "applied"}
          />
          <Timeline events={events} />
          {app.status !== "saved" ? (
            <Link href={`/apply/${job.id}`} className="text-[12.5px] font-medium text-green-strong">Open the application pack</Link>
          ) : null}
        </div>
      </details>
    </li>
  );
}

async function Tracker({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const justApplied = typeof params.applied === "string" ? params.applied : null;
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

  if (!apps.length) {
    return (
      <div className="flex max-w-[60ch] flex-col items-start gap-3 px-5 py-10 sm:px-8">
        <KanbanSquare size={28} className="text-green" />
        <h1 className="font-display text-[28px] font-semibold">Your applications will appear here</h1>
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
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Applications</h1>

        {applied ? (
          <p role="status" className="flex max-w-[70ch] items-start gap-2 rounded-lg bg-green-wash px-3.5 py-2.5 text-[14px] text-green-strong">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <span>
              {applied.job.company} is in your tracker.
              {applied.follow_up_on ? ` If they haven't replied by ${formatPk(`${applied.follow_up_on}T12:00:00+05:00`, false)}, you'll see a follow-up reminder here.` : ""}
            </span>
          </p>
        ) : null}

        <dl className="flex flex-wrap gap-x-10 gap-y-3" aria-label="Your last 7 days">
          {[
            ["Applied this week", summary.appliedThisWeek],
            ["Replies this week", summary.repliesThisWeek],
            ["Interviews this week", summary.interviewsThisWeek],
            ["Reply rate overall", summary.responseRate === null ? "None yet" : `${summary.responseRate}%`],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-[12.5px] text-muted">{label}</dt>
              <dd className="font-display text-[26px] leading-none font-semibold tabular-nums">{value}</dd>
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

      <div className="relative -mx-5 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8">
        <div className="flex flex-col gap-6 md:grid md:auto-cols-[minmax(220px,1fr)] md:grid-flow-col md:gap-4">
          {STAGES.map((stage) => {
            const column = apps.filter((a) => a.status === stage);
            return (
              <section key={stage} aria-labelledby={`col-${stage}`} className="flex flex-col gap-3">
                <h2 id={`col-${stage}`} className="flex items-center gap-2 px-1 text-[14px] font-semibold">
                  <span className={clsx("h-2 w-2 rounded-full", STAGE_DOT[stage])} aria-hidden="true" />
                  {STAGE_LABELS[stage]}
                  <span className="font-normal text-muted tabular-nums">{column.length}</span>
                </h2>
                {column.length ? (
                  <ul className="flex flex-col gap-3">
                    {column.map((app) => (
                      <Card key={app.job.id} app={app} events={eventsByJob.get(app.job.id) ?? []} today={today} now={now}
                        highlight={app.job.id === justApplied} />
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[12.5px] text-muted">
                    {stage === "saved" ? "Save jobs from the list" : "Nothing here yet"}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </div>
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

import { CalendarClock, MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CompanyLogo } from "@/components/company-logo";
import { StartMockButton } from "@/components/interview/start-mock";
import { getApplications, getMasterCv, getMockSessions } from "@/lib/data";
import type { MockSession } from "@/lib/interview";
import { formatPk, type Application } from "@/lib/tracker";

export const metadata: Metadata = { title: "Interview prep" };

/** Finished scores, oldest to newest, as a small line so progress is visible at a glance. */
function Trend({ sessions }: { sessions: MockSession[] }) {
  const points = sessions
    .filter((s) => s.finished_at && s.overall !== null)
    .reverse()
    .slice(-12)
    .map((s) => s.overall as number);
  if (points.length < 2) return null;
  const w = 220;
  const h = 48;
  const step = w / (points.length - 1);
  const path = points.map((p, i) => `${i ? "L" : "M"}${(i * step).toFixed(1)},${(h - (p / 100) * h).toFixed(1)}`).join(" ");
  const change = points[points.length - 1] - points[0];
  return (
    <figure className="flex items-center gap-4">
      <svg width={w} height={h} viewBox={`-2 -2 ${w + 4} ${h + 4}`} aria-hidden="true" className="overflow-visible">
        <path d={path} fill="none" stroke="var(--color-green)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={i * step} cy={h - (p / 100) * h} r={i === points.length - 1 ? 3.5 : 2} fill="var(--color-green)" />
        ))}
      </svg>
      <figcaption className="text-[13.5px] text-ink-soft">
        Last {points.length} sessions: {points[0]} to {points[points.length - 1]}
        {change > 0 ? `, up ${change} points` : change < 0 ? `, down ${-change} points` : ""}
      </figcaption>
    </figure>
  );
}

function JobRow({ app, now }: { app: Application; now: number }) {
  const upcoming = app.interview_at && new Date(app.interview_at).getTime() > now;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
      <CompanyLogo name={app.job.company} src={app.job.company_logo} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{app.job.title}</p>
        <p className="truncate text-[13.5px] text-ink-soft">{app.job.company}</p>
        {app.interview_at ? (
          <p className={upcoming ? "mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-green-strong" : "mt-0.5 text-[13px] text-muted"}>
            <CalendarClock size={14} /> Interview {formatPk(app.interview_at)}
          </p>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <Link href={`/interview/${app.job.id}`} className="inline-flex h-10 items-center rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink">
          Prep sheet
        </Link>
        <StartMockButton target={app.job.id} label="Practise" quiet />
      </div>
    </li>
  );
}

async function Hub() {
  const [{ apps }, sessions, cv] = await Promise.all([getApplications(), getMockSessions(), getMasterCv()]);
  const interviewing = apps
    .filter((a) => a.status === "interview")
    .sort((a, b) => (a.interview_at ?? "9999").localeCompare(b.interview_at ?? "9999"));
  const now = new Date().getTime();
  const applied = apps.filter((a) => a.status === "applied" || a.status === "offer").slice(0, 8);

  return (
    <div className="flex max-w-[900px] flex-col gap-10 px-5 py-8 sm:px-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-[24px] sm:text-[27px] leading-tight font-semibold tracking-[-0.015em]">Interview prep</h1>
        <p className="max-w-[65ch] text-[15px] text-ink-soft">
          A prep sheet for each job with the questions you&apos;re likely to hear, and mock interviews that score your answers and tell
          you what to fix.
        </p>
      </header>

      {!cv ? (
        <p className="max-w-[65ch] rounded-lg bg-amber-wash px-4 py-3 text-[14px] text-ink-soft">
          Add your <Link href="/cv" className="font-semibold text-ink underline underline-offset-2">master CV</Link> first: the
          questions and the projects you can use to answer them come from it.
        </p>
      ) : null}

      <section aria-labelledby="upcoming" className="flex flex-col gap-1">
        <h2 id="upcoming" className="font-display text-[20px] font-semibold">Your interviews</h2>
        {interviewing.length ? (
          <ul className="divide-y divide-line">{interviewing.map((a) => <JobRow key={a.job.id} app={a} now={now} />)}</ul>
        ) : (
          <p className="max-w-[65ch] text-[14px] text-muted">
            When a company invites you, move the job to Interview in your{" "}
            <Link href="/tracker" className="font-medium text-green-strong">applications</Link> and it shows here.
          </p>
        )}
      </section>

      {applied.length ? (
        <section aria-labelledby="applied" className="flex flex-col gap-1">
          <h2 id="applied" className="font-display text-[20px] font-semibold">Get ready early</h2>
          <p className="text-[13.5px] text-muted">Jobs you&apos;ve applied to. Practising before they reply makes the first call easier.</p>
          <ul className="divide-y divide-line">{applied.map((a) => <JobRow key={a.job.id} app={a} now={now} />)}</ul>
        </section>
      ) : null}

      <section aria-labelledby="general" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="general" className="font-display text-[18px] font-semibold">General practice</h2>
          <p className="mt-0.5 max-w-[55ch] text-[14px] text-ink-soft">Common questions for any software role, based on your CV.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/interview/general" className="inline-flex h-10 items-center rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink">
            Prep sheet
          </Link>
          <StartMockButton target="general" label="Practise" quiet />
        </div>
      </section>

      <section aria-labelledby="history" className="flex flex-col gap-3">
        <h2 id="history" className="font-display text-[20px] font-semibold">Practice history</h2>
        {sessions.length ? (
          <>
            <Trend sessions={sessions} />
            <ul className="divide-y divide-line border-y border-line">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link href={`/interview/session/${s.id}`} className="flex items-center gap-4 py-3 hover:bg-sunken/60">
                    <span className="w-12 font-display text-[18px] font-semibold tabular-nums">
                      {s.finished_at ? s.overall ?? 0 : ""}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-medium">
                        {s.role_title}
                        {s.company ? ` at ${s.company}` : ""}
                      </span>
                      <span className="text-[12.5px] text-muted">{formatPk(s.started_at)}</span>
                    </span>
                    <span className={s.finished_at ? "text-[13px] text-muted" : "text-[13px] font-medium text-amber"}>
                      {s.finished_at ? "View results" : "Continue"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="flex items-center gap-2 text-[14px] text-muted">
            <MessageSquareText size={16} /> Your mock interviews and scores will appear here.
          </p>
        )}
      </section>
    </div>
  );
}

export default function InterviewPage() {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Loading interview prep…</p>}>
      <Hub />
    </Suspense>
  );
}

import { ArrowLeft, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { deleteMock } from "@/app/interview-actions";
import { StartMockButton } from "@/components/interview/start-mock";
import { getMockSession } from "@/lib/data";
import { CATEGORY_LABELS, summarizeMock, type MockSession } from "@/lib/interview";
import { formatPk } from "@/lib/tracker";

import { MockRunner } from "./mock-runner";

export const metadata: Metadata = { title: "Mock interview" };

function Results({ session }: { session: MockSession }) {
  const summary = summarizeMock(session.items);
  const target = session.job_id ?? "general";
  const ai = session.items.some((i) => i.feedback?.source === "ai");

  return (
    <div className="flex flex-col gap-9">
      <section aria-labelledby="score" className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <div>
            <h2 id="score" className="text-[13.5px] font-medium text-muted">Your score</h2>
            <p className="font-display text-[56px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
              {summary.overall ?? 0}
              <span className="text-[22px] text-muted"> / 100</span>
            </p>
          </div>
          <p className="pb-1.5 text-[14px] text-ink-soft">
            {summary.answered} of {session.items.length} answered. {ai ? "Reviewed by AI." : "Scored by JobPilot's own checks."}
          </p>
        </div>
        {session.review ? <p className="max-w-[70ch] text-[15px] leading-relaxed">{session.review}</p> : null}
        {summary.focus ? (
          <p className="max-w-[70ch] text-[14.5px] text-ink-soft">
            Practise next: <span className="font-semibold text-ink">{summary.focus}</span>. Open the prep sheet for more questions like it.
          </p>
        ) : null}
        {summary.byCategory.length ? (
          <dl className="grid max-w-[560px] grid-cols-[minmax(0,auto)_1fr_auto] items-center gap-x-3 gap-y-2 text-[13.5px]">
            {summary.byCategory.map((c) => (
              <div key={c.category} className="contents">
                <dt className="text-ink-soft">{CATEGORY_LABELS[c.category]}</dt>
                <dd className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                  <div className={c.score >= 7 ? "h-full bg-green" : c.score >= 5 ? "h-full bg-amber" : "h-full bg-rose"} style={{ width: `${c.score * 10}%` }} />
                </dd>
                <dd className="text-right font-medium tabular-nums">{c.score} / 10</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <StartMockButton target={target} label="Practise again" />
          <Link href={`/interview/${target}`} className="inline-flex h-10 items-center rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink">
            Open the prep sheet
          </Link>
        </div>
      </section>

      <section aria-labelledby="answers" className="flex flex-col gap-4">
        <h2 id="answers" className="font-display text-[20px] font-semibold">Your answers</h2>
        <ol className="flex flex-col gap-4">
          {session.items.map((item, i) => (
            <li key={item.question.id} className="flex flex-col gap-3 rounded-xl border border-line p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[12.5px] text-muted">Question {i + 1}, {CATEGORY_LABELS[item.question.category]}</p>
                  <h3 className="mt-0.5 max-w-[65ch] text-[16px] leading-snug font-semibold">{item.question.text}</h3>
                </div>
                <p className="shrink-0 font-display text-[20px] font-semibold tabular-nums">
                  {item.feedback?.score ?? 0}
                  <span className="text-[13px] text-muted"> / 10</span>
                </p>
              </div>
              {item.answer ? (
                <p className="max-w-[70ch] border-l-2 border-line pl-3 text-[14px] whitespace-pre-line text-ink-soft">{item.answer}</p>
              ) : (
                <p className="text-[14px] text-muted">Skipped</p>
              )}
              {item.feedback?.strengths.length ? (
                <ul className="flex max-w-[70ch] list-disc flex-col gap-0.5 pl-5 text-[13.5px] marker:text-green">
                  {item.feedback.strengths.map((s) => <li key={s}>{s}</li>)}
                </ul>
              ) : null}
              {item.feedback?.improve.length ? (
                <ul className="flex max-w-[70ch] list-disc flex-col gap-0.5 pl-5 text-[13.5px] text-ink-soft marker:text-amber">
                  {item.feedback.improve.map((s) => <li key={s}>{s}</li>)}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <form action={deleteMock.bind(null, session.id)}>
        <button type="submit" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-rose">
          <Trash2 size={15} /> Delete this practice session
        </button>
      </form>
    </div>
  );
}

async function Session({ params }: { params: Promise<{ sid: string }> }) {
  const { sid } = await params;
  const session = await getMockSession(sid);
  if (!session) notFound();

  return (
    <div className="flex max-w-[820px] flex-col gap-8 px-5 py-8 sm:px-8">
      <header>
        <Link href="/interview" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink">
          <ArrowLeft size={15} /> Interview prep
        </Link>
        <h1 className="mt-3 font-display text-[22px] leading-tight font-semibold">
          {session.finished_at ? "Mock interview results" : "Mock interview"}: {session.role_title}
          {session.company ? ` at ${session.company}` : ""}
        </h1>
        <p className="mt-1 text-[13.5px] text-muted">
          {session.finished_at ? `Practised on ${formatPk(session.finished_at)}` : "Take your time. Answer as you would in the real interview."}
        </p>
      </header>
      {session.finished_at ? (
        <Results session={session} />
      ) : (
        <MockRunner
          sessionId={session.id}
          items={session.items.map((i) => ({
            text: i.question.text,
            category: CATEGORY_LABELS[i.question.category].toLowerCase(),
            tips: i.question.tips,
            evidence: i.question.evidence,
            feedback: i.feedback,
          }))}
        />
      )}
    </div>
  );
}

export default function SessionPage(props: PageProps<"/interview/session/[sid]">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Loading your practice session…</p>}>
      <Session params={props.params} />
    </Suspense>
  );
}

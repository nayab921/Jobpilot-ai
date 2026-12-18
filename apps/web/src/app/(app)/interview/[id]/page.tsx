import { ArrowLeft, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PrintButton, StartMockButton } from "@/components/interview/start-mock";
import { getApplication, getJob, getMasterCv } from "@/lib/data";
import { CATEGORIES, CATEGORY_LABELS, prepSheet } from "@/lib/interview";
import { formatPk } from "@/lib/tracker";

export const metadata: Metadata = { title: "Interview prep" };

const CATEGORY_NOTES: Record<(typeof CATEGORIES)[number], string> = {
  intro: "Almost every interview starts here. Practise these out loud until they feel natural.",
  project: "Expect follow-up questions on these. Know why you made each choice.",
  technical: "Based on the skills this job asks for that are on your CV.",
  gap: "The job asks for these and your CV doesn't show them. Be honest and show a plan.",
  behavioral: "Prepare one real story for each. The same story can answer several.",
  remote: "Remote employers check that you can work well without being in the room.",
};

function Chips({ items, tone }: { items: string[]; tone: "have" | "missing" }) {
  if (!items.length) return <p className="text-[13.5px] text-muted">None</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <li
          key={s}
          className={
            tone === "have"
              ? "rounded-md bg-green-wash px-2 py-0.5 text-[13px] font-medium text-green-strong"
              : "rounded-md bg-amber-wash px-2 py-0.5 text-[13px] font-medium text-amber"
          }
        >
          {s}
        </li>
      ))}
    </ul>
  );
}

async function Prep({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const general = id === "general";
  const [cv, job, app] = await Promise.all([getMasterCv(), general ? null : getJob(id), general ? null : getApplication(id)]);

  if (!general && !job) {
    return (
      <div className="p-8">
        <p className="font-display text-[20px] font-semibold">This job is no longer available</p>
        <Link href="/interview" className="mt-3 inline-block font-medium text-green-strong">Back to interview prep</Link>
      </div>
    );
  }
  if (!cv) {
    return (
      <div className="flex max-w-[60ch] flex-col items-start gap-3 p-8">
        <FileText size={28} className="text-green" />
        <h1 className="font-display text-[26px] font-semibold">First, add your master CV</h1>
        <p className="text-ink-soft">Interview questions and the projects you can use to answer them come from it.</p>
        <Link href="/cv" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Set up my master CV</Link>
      </div>
    );
  }

  const sheet = prepSheet(cv, job);
  const title = general ? "General interview practice" : `${sheet.role} at ${sheet.company}`;

  return (
    <div className="prep-print flex max-w-[860px] flex-col gap-9 px-5 py-8 sm:px-8">
      <header className="flex flex-col gap-4">
        <Link href="/interview" className="print-hide inline-flex w-fit items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink">
          <ArrowLeft size={15} /> Interview prep
        </Link>
        <div>
          <h1 className="font-display text-[24px] sm:text-[27px] leading-[1.1] font-semibold tracking-[-0.015em] text-balance">{title}</h1>
          <p className="mt-1.5 max-w-[65ch] text-[15px] text-ink-soft">
            {app?.interview_at
              ? `Your interview is on ${formatPk(app.interview_at)} (Pakistan time). `
              : ""}
            The questions you&apos;re most likely to hear, and which part of your CV answers each one.
          </p>
        </div>
        <div className="print-hide flex flex-wrap gap-2">
          <StartMockButton target={general ? "general" : (job?.id as string)} />
          <PrintButton />
        </div>
      </header>

      {!general ? (
        <section aria-labelledby="focus" className="grid gap-5 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2">
          <h2 id="focus" className="sr-only">Skills this job asks for</h2>
          <div className="flex flex-col gap-2">
            <h3 className="text-[14px] font-semibold">You have, so expect questions on</h3>
            <Chips items={sheet.skillsYouHave} tone="have" />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-[14px] font-semibold">The job asks for, not on your CV</h3>
            <Chips items={sheet.skillsToBrushUp} tone="missing" />
          </div>
        </section>
      ) : null}

      {CATEGORIES.map((category) => {
        const questions = sheet.questions.filter((q) => q.category === category);
        if (!questions.length) return null;
        return (
          <section key={category} aria-labelledby={`cat-${category}`} className="flex flex-col gap-3">
            <div>
              <h2 id={`cat-${category}`} className="font-display text-[20px] font-semibold">{CATEGORY_LABELS[category]}</h2>
              <p className="mt-0.5 max-w-[70ch] text-[13.5px] text-muted">{CATEGORY_NOTES[category]}</p>
            </div>
            <ul className="flex flex-col divide-y divide-line border-y border-line">
              {questions.map((q) => (
                <li key={q.id} className="flex flex-col gap-2 py-4">
                  <p className="max-w-[70ch] text-[15.5px] leading-snug font-medium">{q.text}</p>
                  {q.evidence.length ? (
                    <p className="text-[13.5px] text-ink-soft">
                      <span className="text-muted">Answer with: </span>
                      {q.evidence.join(", ")}
                    </p>
                  ) : null}
                  <ul className="flex max-w-[70ch] list-disc flex-col gap-0.5 pl-5 text-[13.5px] text-ink-soft marker:text-line-strong">
                    {q.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="ask" className="flex flex-col gap-3">
        <div>
          <h2 id="ask" className="font-display text-[20px] font-semibold">Questions to ask them</h2>
          <p className="mt-0.5 text-[13.5px] text-muted">Interviews usually end with “Do you have any questions?”. Always ask one or two.</p>
        </div>
        <ul className="flex max-w-[70ch] list-disc flex-col gap-1.5 pl-5 text-[15px] marker:text-green">
          {sheet.questionsToAsk.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function PrepPage(props: PageProps<"/interview/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Preparing your interview sheet…</p>}>
      <Prep params={props.params} />
    </Suspense>
  );
}

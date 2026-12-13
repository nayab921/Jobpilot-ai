"use client";

import clsx from "clsx";
import { Check, CheckCircle2, Copy, ExternalLink, FileText, Save, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { markApplied, savePack, writeAnswers } from "@/app/application-actions";
import { generateCoverLetter } from "@/app/cv-actions";
import { QUESTIONS } from "@/lib/answers";
import type { Answers, Stage } from "@/lib/tracker";

const button =
  "inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink disabled:opacity-50";
// field-sizing grows each box to fit its text (rows is the fallback where it isn't supported).
const field =
  "w-full rounded-lg border border-line bg-paper p-3 [field-sizing:content] text-[14px] leading-relaxed focus:border-green focus:outline-none";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      disabled={!text}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-[12.5px] font-medium text-muted hover:bg-sunken hover:text-ink disabled:opacity-40"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Copied" : "Copy"}
    </button>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-4">
      <span
        aria-hidden="true"
        className={clsx(
          "flex h-8 w-8 items-center justify-center rounded-full text-[14px] font-semibold tabular-nums",
          done ? "bg-green text-white dark:text-paper" : "border border-line-strong text-ink-soft",
        )}
      >
        {done ? <Check size={16} strokeWidth={2.5} /> : n}
      </span>
      <div className="flex min-w-0 flex-col gap-3 pb-9">
        <h2 className="pt-1 font-display text-[18px] font-semibold">
          {title}
          {done ? <span className="sr-only"> (done)</span> : null}
        </h2>
        {children}
      </div>
    </li>
  );
}

export function ApplyPack(props: {
  jobId: string;
  status: Stage | null;
  postingUrl: string | null;
  source: string;
  aiReady: boolean;
  initialLetter: string;
  initialAnswers: Answers;
}) {
  const router = useRouter();
  const [letter, setLetter] = useState(props.initialLetter);
  const [answers, setAnswers] = useState<Answers>(props.initialAnswers);
  const [notes, setNotes] = useState<{ letter: string[]; answers: string[] }>({ letter: [], answers: [] });
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState<null | "letter" | "answers" | "save" | "apply">(null);
  const [, start] = useTransition();
  const applied = props.status !== null && props.status !== "saved";

  function run(kind: NonNullable<typeof busy>, task: () => Promise<void>) {
    setBusy(kind);
    setMessage(null);
    start(async () => {
      try {
        await task();
      } finally {
        setBusy(null);
      }
    });
  }

  const writeLetter = () =>
    run("letter", async () => {
      const r = await generateCoverLetter(props.jobId);
      if (r.letter) setLetter(r.letter);
      setNotes((n) => ({ ...n, letter: r.notes }));
    });

  const fillAnswers = () =>
    run("answers", async () => {
      const r = await writeAnswers(props.jobId);
      // Keep anything the user already typed; only fill empty answers.
      setAnswers((current) => ({ ...r.answers, ...Object.fromEntries(Object.entries(current).filter(([, v]) => v.trim())) }));
      setNotes((n) => ({ ...n, answers: r.notes }));
    });

  const save = () =>
    run("save", async () => {
      const r = await savePack(props.jobId, { coverLetter: letter, answers });
      setMessage(r.ok ? { tone: "ok", text: "Saved. You can come back to this pack any time." } : { tone: "error", text: r.error });
    });

  const apply = () =>
    run("apply", async () => {
      const r = await markApplied(props.jobId, { coverLetter: letter, answers });
      if (!r.ok) setMessage({ tone: "error", text: r.error });
      else router.push(`/tracker?applied=${props.jobId}`);
    });

  const answered = QUESTIONS.filter((q) => answers[q.key]?.trim()).length;

  return (
    <div className="flex flex-col">
      <ol className="flex flex-col">
        <Step n={1} title="Your tailored CV" done={false}>
          <p className="text-[14px] text-ink-soft">Your most relevant projects first, on one A4 page. Save it as a PDF to upload.</p>
          <Link href={`/tailor/${props.jobId}`} className={clsx(button, "w-fit")}>
            <FileText size={16} /> Open the tailored CV
          </Link>
        </Step>

        <Step n={2} title="Cover letter" done={Boolean(letter.trim())}>
          {!letter ? (
            <p className="text-[14px] text-ink-soft">
              {props.aiReady
                ? "Written from your CV only. Any skill you don't have is caught and removed."
                : "AI writing isn't set up, so you'll get a clear template letter built from your CV."}
            </p>
          ) : null}
          <button type="button" onClick={writeLetter} disabled={busy !== null}
            className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-60">
            <Sparkles size={16} /> {busy === "letter" ? "Writing…" : letter ? "Write again" : "Write my cover letter"}
          </button>
          {notes.letter.map((n) => (
            <p key={n} role="status" className="text-[13px] text-ink-soft">{n}</p>
          ))}
          {letter ? (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label htmlFor="letter" className="text-[13px] font-medium text-ink-soft">Letter text (edit freely)</label>
                <CopyButton text={letter} label="cover letter" />
              </div>
              <textarea id="letter" value={letter} onChange={(e) => setLetter(e.target.value)} rows={12} maxLength={4000} className={field} />
            </div>
          ) : null}
        </Step>

        <Step n={3} title="Answers for the application form" done={answered === QUESTIONS.length}>
          <p className="text-[14px] text-ink-soft">
            Most forms ask these. Fill them once here, then copy each answer into the form.
          </p>
          <button type="button" onClick={fillAnswers} disabled={busy !== null}
            className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-60">
            <Sparkles size={16} /> {busy === "answers" ? "Writing…" : answered ? "Fill empty answers" : "Fill answers from my CV"}
          </button>
          {notes.answers.map((n) => (
            <p key={n} role="status" className="text-[13px] text-ink-soft">{n}</p>
          ))}
          <div className="flex flex-col gap-4">
            {QUESTIONS.map((q) => (
              <div key={q.key} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`a-${q.key}`} className="text-[13.5px] font-medium">{q.label}</label>
                  <CopyButton text={answers[q.key] ?? ""} label={`answer: ${q.label}`} />
                </div>
                <textarea
                  id={`a-${q.key}`}
                  value={answers[q.key] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.key]: e.target.value }))}
                  rows={q.ai ? 4 : 2}
                  maxLength={1200}
                  className={field}
                />
              </div>
            ))}
          </div>
        </Step>

        <Step n={4} title={`Apply on ${props.source}`} done={opened || applied}>
          <p className="text-[14px] text-ink-soft">
            JobPilot never submits for you. Open the posting, upload your CV and paste your answers. Check the details once
            before you press submit.
          </p>
          {props.postingUrl ? (
            <a href={props.postingUrl} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}
              className={clsx(button, "w-fit")}>
              Open the job posting <ExternalLink size={15} />
            </a>
          ) : (
            <p className="text-[13.5px] text-amber">This posting has no safe link. Search for it on the company&apos;s site.</p>
          )}
        </Step>

        <Step n={5} title="Mark it as applied" done={applied}>
          {applied ? (
            <p className="flex items-center gap-2 text-[14px] text-green-strong">
              <CheckCircle2 size={17} /> This job is in your tracker.{" "}
              <Link href="/tracker" className="font-medium underline underline-offset-2">Open the tracker</Link>
            </p>
          ) : (
            <p className="text-[14px] text-ink-soft">
              After you submit, mark it here. JobPilot saves this pack, starts your tracker entry and reminds you to follow up in
              7 days.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {!applied ? (
              <button type="button" onClick={apply} disabled={busy !== null}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
                <CheckCircle2 size={16} /> {busy === "apply" ? "Saving…" : "I've applied"}
              </button>
            ) : null}
            <button type="button" onClick={save} disabled={busy !== null} className={button}>
              <Save size={16} /> {busy === "save" ? "Saving…" : "Save pack"}
            </button>
          </div>
          <p role="status" className={clsx("min-h-5 text-[13px]", message?.tone === "error" ? "text-rose" : "text-green-strong")}>
            {message?.text}
          </p>
        </Step>
      </ol>
    </div>
  );
}

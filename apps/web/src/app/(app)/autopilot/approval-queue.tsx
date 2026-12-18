"use client";

import { Check, ChevronDown, ExternalLink, FileText, Loader2, Rocket, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { setJobStatus } from "@/app/actions";
import { markApplied } from "@/app/application-actions";
import { autopilotCandidates, prepareApplication } from "@/app/autopilot-actions";
import { QUESTIONS } from "@/lib/answers";
import type { Answers } from "@/lib/tracker";

export type QueueItem = {
  id: string;
  title: string;
  company: string;
  source: string;
  score: number | null;
  matched: string[];
  url: string | null;
  coverLetter: string;
  answers: Answers;
};

type Progress = { total: number; done: number; current: string | null; errors: string[] };

const button =
  "inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink disabled:opacity-50";

function QueueCard({ item }: { item: QueueItem }) {
  const [open, setOpen] = useState(false);
  const [letter, setLetter] = useState(item.coverLetter);
  const [state, setState] = useState<"idle" | "approved" | "skipped">("idle");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function approve() {
    setError(null);
    // Open the tab inside the click, before any await, so the browser doesn't block it as a pop-up.
    if (item.url) window.open(item.url, "_blank", "noopener,noreferrer");
    navigator.clipboard?.writeText(letter).catch(() => {});
    start(async () => {
      const r = await markApplied(item.id, { coverLetter: letter, answers: item.answers });
      if (!r.ok) return setError(r.error);
      setState("approved"); // no refresh: the card stays to confirm what happened
    });
  }

  function skip() {
    setError(null);
    start(async () => {
      const r = await setJobStatus(item.id, "hidden");
      if (!r.ok) return setError(r.error);
      setState("skipped");
    });
  }

  if (state !== "idle") {
    return (
      <li className="rounded-xl border border-line bg-surface px-4 py-3 text-[14px] text-ink-soft">
        {state === "approved" ? (
          <span className="inline-flex items-center gap-2 text-green-strong"><Check size={16} /> {item.company}: marked applied. Cover letter copied; paste it on the page that opened.</span>
        ) : (
          <span>{item.company}: skipped.</span>
        )}
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-[1_1_16rem]">
          <p className="text-[15.5px] font-semibold">{item.title}</p>
          <p className="text-[13.5px] text-ink-soft">
            {item.company} · {item.source}
            {item.score !== null ? <> · <span className="font-medium text-green-strong">{item.score}% match</span></> : null}
          </p>
          {item.matched.length ? <p className="mt-0.5 text-[12.5px] text-muted">Your skills it wants: {item.matched.join(", ")}</p> : null}
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <button type="button" onClick={approve} disabled={pending}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg sm:flex-none bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
            <Check size={16} /> Approve &amp; apply {item.url ? <ExternalLink size={14} /> : null}
          </button>
          <button type="button" onClick={skip} disabled={pending} className={button}><X size={16} /> Skip</button>
        </div>
      </div>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-ink">
        <ChevronDown size={15} className={open ? "rotate-180" : ""} /> {open ? "Hide" : "Check"} what was prepared
      </button>
      {open ? (
        <div className="mt-3 flex flex-col gap-3">
          <Link href={`/tailor/${item.id}`} target="_blank" className="inline-flex w-fit items-center gap-1.5 text-[13.5px] font-medium text-green-strong">
            <FileText size={15} /> Tailored CV (save as PDF to upload)
          </Link>
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-medium text-ink-soft">Cover letter (you can edit it)</span>
            <textarea value={letter} onChange={(e) => setLetter(e.target.value)} rows={9}
              className="w-full rounded-lg border border-line bg-paper p-3 text-[13.5px] leading-relaxed focus:border-green focus:outline-none" />
          </label>
          <dl className="flex flex-col gap-2 text-[13.5px]">
            {QUESTIONS.filter((q) => item.answers[q.key]).map((q) => (
              <div key={q.key}>
                <dt className="font-medium">{q.label}</dt>
                <dd className="text-ink-soft">{item.answers[q.key]}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/apply/${item.id}`} className="text-[13px] font-medium text-muted hover:text-ink">Open the full application pack</Link>
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-[13.5px] text-rose">{error}</p> : null}
    </li>
  );
}

export function ApprovalQueue({ items, hasCv, autoFill }: { items: QueueItem[]; hasCv: boolean; autoFill: boolean }) {
  const router = useRouter();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);
  // Keep cards the user already approved or skipped on screen after the server list refreshes without them.
  const [shown, setShown] = useState(items);
  const [lastItems, setLastItems] = useState(items);
  if (items !== lastItems) {
    setLastItems(items);
    setShown((prev) => [...prev, ...items.filter((i) => !prev.some((p) => p.id === i.id))]);
  }

  async function run() {
    setMessage(null);
    const found = await autopilotCandidates();
    if (!found.ok) return setMessage(found.error);
    if (!found.jobs.length) return setMessage("No new strong matches right now. New jobs arrive every few hours; Autopilot checks again when you come back.");
    const p: Progress = { total: found.jobs.length, done: 0, current: null, errors: [] };
    setProgress({ ...p });
    for (const job of found.jobs) {
      p.current = `${job.title} at ${job.company}`;
      setProgress({ ...p });
      const r = await prepareApplication(job.id);
      if (!r.ok) p.errors.push(`${job.company}: ${r.error}`);
      p.done += 1;
      setProgress({ ...p });
    }
    p.current = null;
    setProgress({ ...p });
    router.refresh();
  }

  useEffect(() => {
    // Fill the queue by itself once per visit when few applications are waiting.
    if (!hasCv || !autoFill || started.current) return;
    const key = `autopilot-run-${new Date().toISOString().slice(0, 13)}`; // at most once an hour
    if (sessionStorage.getItem(key)) return;
    const timer = setTimeout(() => {
      started.current = true;
      sessionStorage.setItem(key, "1");
      void run();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCv, autoFill]);

  const running = progress !== null && progress.done < progress.total;

  if (!hasCv) {
    return (
      <div className="mt-8 flex max-w-[60ch] flex-col items-start gap-3">
        <p className="text-ink-soft">Autopilot builds every application from your CV. Upload it first; it takes a few seconds.</p>
        <Link href="/cv" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Upload my CV</Link>
      </div>
    );
  }

  return (
    <div className="mt-6 flex max-w-[820px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void run()} disabled={running}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-60">
          {running ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />} {running ? "Preparing…" : "Find and prepare more"}
        </button>
        <p className="text-[13px] text-muted">{items.length} waiting for your approval</p>
      </div>
      {progress ? (
        <div role="status" className="rounded-lg bg-green-wash px-3 py-2 text-[13.5px] text-green-strong">
          {running
            ? `Preparing ${progress.done + 1} of ${progress.total}: ${progress.current ?? ""}`
            : `Prepared ${progress.total - progress.errors.length} application${progress.total - progress.errors.length === 1 ? "" : "s"}.`}
          {progress.errors.map((e) => <span key={e} className="block text-rose">{e}</span>)}
        </div>
      ) : null}
      {message ? <p role="status" className="text-[14px] text-ink-soft">{message}</p> : null}
      {shown.length ? (
        <ul className="flex flex-col gap-3">{shown.map((item) => <QueueCard key={item.id} item={item} />)}</ul>
      ) : !running ? (
        <p className="text-[14px] text-muted">Nothing waiting yet.</p>
      ) : null}
    </div>
  );
}

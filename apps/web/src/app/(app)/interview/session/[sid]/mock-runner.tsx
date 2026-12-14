"use client";

import clsx from "clsx";
import { ArrowRight, Lightbulb, Mic, MicOff, Volume2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

import { answerQuestion, finishMock } from "@/app/interview-actions";
import type { Feedback } from "@/lib/interview";

export type RunnerItem = { text: string; category: string; tips: string[]; evidence: string[]; feedback: Feedback | null };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

const AUTO_READ_KEY = "jobpilot:auto-read";

export function MockRunner({ sessionId, items: initial }: { sessionId: string; items: RunnerItem[] }) {
  const [items, setItems] = useState(initial);
  const firstOpen = items.findIndex((i) => !i.feedback);
  const [index, setIndex] = useState(firstOpen === -1 ? items.length : firstOpen);
  const [answer, setAnswer] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  const [canDictate, setCanDictate] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [pending, start] = useTransition();
  const recognition = useRef<Recognition | null>(null);
  const base = useRef("");
  const heading = useRef<HTMLHeadingElement>(null);

  const current = items[index];
  const done = index >= items.length;
  const showingFeedback = Boolean(current?.feedback);

  useEffect(() => {
    // Browser features are only known after mounting.
    /* eslint-disable react-hooks/set-state-in-effect */
    setCanDictate(Boolean(getRecognition()));
    setCanSpeak("speechSynthesis" in window);
    try {
      setAutoRead(localStorage.getItem(AUTO_READ_KEY) === "1");
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    return () => {
      recognition.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  // The interview clock runs while the question is unanswered.
  useEffect(() => {
    if (done || showingFeedback) return;
    const startedAt = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [index, done, showingFeedback]);

  useEffect(() => {
    if (done || showingFeedback) return;
    heading.current?.focus();
    if (autoRead && current) speak(current.text);
    // Only when a new question appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  function speak(text: string) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }

  function toggleDictation() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Ctor = getRecognition();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    base.current = answer ? `${answer.trimEnd()} ` : "";
    rec.onresult = (e) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setAnswer(base.current + finalText + interim);
    };
    rec.onerror = (e) =>
      setVoiceNote(e.error === "not-allowed" ? "Microphone access was blocked. Allow it in the browser to dictate." : "Dictation stopped. You can keep typing.");
    rec.onend = () => setListening(false);
    recognition.current = rec;
    setVoiceNote(null);
    rec.start();
    setListening(true);
  }

  function submit(skip: boolean) {
    recognition.current?.stop();
    setError(null);
    const text = skip ? "" : answer;
    start(async () => {
      const result = await answerQuestion(sessionId, index, text, seconds);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setItems((list) => list.map((item, i) => (i === index ? { ...item, feedback: result.feedback } : item)));
    });
  }

  function next() {
    setAnswer("");
    setSeconds(0);
    setIndex((i) => i + 1);
  }

  function finish() {
    setError(null);
    start(async () => {
      const result = await finishMock(sessionId);
      if (result && !result.ok) setError(result.error);
    });
  }

  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  if (done) {
    const answered = items.filter((i) => i.feedback && i.feedback.score > 0).length;
    return (
      <div className="flex flex-col items-start gap-4 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <h2 className="font-display text-[24px] font-semibold">That&apos;s the last question</h2>
        <p className="max-w-[60ch] text-[15px] text-ink-soft">
          You answered {answered} of {items.length}. See your score, what went well, and what to practise next.
        </p>
        <button type="button" onClick={finish} disabled={pending}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-green px-5 text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
          {pending ? "Reviewing your answers…" : "See my results"}
        </button>
        {error ? <p role="alert" className="text-[13.5px] text-rose">{error}</p> : null}
      </div>
    );
  }

  const feedback = current.feedback;
  const overTime = seconds >= 180;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <ol className="flex flex-1 gap-1.5" aria-label={`Question ${index + 1} of ${items.length}`}>
          {items.map((item, i) => (
            <li
              key={i}
              className={clsx(
                "h-1.5 flex-1 rounded-full",
                i < index || (i === index && feedback) ? "bg-green" : i === index ? "bg-ink" : "bg-line",
              )}
            />
          ))}
        </ol>
        <span
          className={clsx("w-14 text-right font-display text-[15px] font-semibold tabular-nums", overTime ? "text-amber" : "text-ink-soft")}
          aria-label={`Time on this question: ${clock(seconds)}`}
          title={overTime ? "Over 3 minutes: try to keep answers to 1–2 minutes" : undefined}
        >
          {clock(seconds)}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-[13.5px] font-medium text-muted">
          Question {index + 1} of {items.length}, {current.category}
        </p>
        <h2 ref={heading} tabIndex={-1} className="font-display text-[26px] leading-[1.2] font-semibold tracking-[-0.01em] text-balance outline-none sm:text-[30px]">
          {current.text}
        </h2>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {canSpeak ? (
            <>
              <button type="button" onClick={() => speak(current.text)} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink-soft hover:text-ink">
                <Volume2 size={16} /> Read aloud
              </button>
              <label className="inline-flex items-center gap-2 text-[13.5px] text-ink-soft">
                <input
                  type="checkbox"
                  checked={autoRead}
                  onChange={(e) => {
                    setAutoRead(e.target.checked);
                    try {
                      localStorage.setItem(AUTO_READ_KEY, e.target.checked ? "1" : "0");
                    } catch {}
                  }}
                  className="h-4 w-4 accent-[var(--color-green)]"
                />
                Read every question aloud
              </label>
            </>
          ) : null}
          {!feedback ? (
            <details className="w-full">
              <summary className="inline-flex cursor-pointer items-center gap-1.5 text-[13.5px] font-medium text-ink-soft hover:text-ink">
                <Lightbulb size={16} /> Show a hint
              </summary>
              <div className="mt-2 flex flex-col gap-1 rounded-lg bg-sunken p-3 text-[13.5px] text-ink-soft">
                {current.evidence.length ? <p><span className="text-muted">Answer with: </span>{current.evidence.join(", ")}</p> : null}
                {current.tips.map((t) => (
                  <p key={t}>{t}</p>
                ))}
              </div>
            </details>
          ) : null}
        </div>
      </div>

      {!feedback ? (
        <div className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <label htmlFor="answer" className="text-[13.5px] font-medium">Your answer</label>
            <span className="text-[12.5px] text-muted tabular-nums">{words} words</span>
          </div>
          <textarea
            id="answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            rows={8}
            maxLength={3000}
            placeholder="Answer as you would out loud. About 60 to 200 words is a good length."
            className="min-h-48 w-full rounded-xl border border-line bg-paper p-4 text-[15px] leading-relaxed [field-sizing:content] focus:border-green focus:outline-none"
          />
          {canDictate ? (
            <div className="flex flex-col gap-1">
              <button type="button" onClick={toggleDictation} aria-pressed={listening}
                className={clsx(
                  "inline-flex h-10 w-fit items-center gap-2 rounded-lg border px-3.5 text-[14px] font-medium",
                  listening ? "border-rose bg-rose/10 text-rose" : "border-line text-ink-soft hover:text-ink",
                )}>
                {listening ? <MicOff size={16} /> : <Mic size={16} />} {listening ? "Stop dictation" : "Answer by speaking"}
              </button>
              <p className="text-[12.5px] text-muted">
                {voiceNote ?? "Your browser turns speech into text. In Chrome this goes through Google's speech service."}
              </p>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" onClick={() => submit(false)} disabled={pending || !answer.trim()}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-green px-5 text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-50 dark:text-paper">
              {pending ? "Checking…" : "Submit answer"}
            </button>
            <button type="button" onClick={() => submit(true)} disabled={pending}
              className="h-11 rounded-lg px-4 text-[14px] font-medium text-muted hover:text-ink disabled:opacity-50">
              Skip this question
            </button>
          </div>
        </div>
      ) : (
        <section aria-live="polite" aria-labelledby="fb-title" className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-baseline gap-3">
            <h3 id="fb-title" className="text-[14px] font-semibold text-ink-soft">Quick feedback</h3>
            <p className="font-display text-[28px] leading-none font-semibold tabular-nums">
              {feedback.score}
              <span className="text-[16px] text-muted"> / 10</span>
            </p>
          </div>
          {feedback.strengths.length ? (
            <div>
              <p className="text-[13px] font-semibold text-green-strong">What worked</p>
              <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-[14px] text-ink-soft">
                {feedback.strengths.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          ) : null}
          {feedback.improve.length ? (
            <div>
              <p className="text-[13px] font-semibold text-amber">To improve</p>
              <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-[14px] text-ink-soft">
                {feedback.improve.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          ) : null}
          <button type="button" onClick={next}
            className="inline-flex h-11 w-fit items-center gap-2 rounded-lg bg-ink px-5 text-[15px] font-semibold text-paper">
            {index + 1 < items.length ? "Next question" : "Finish"} <ArrowRight size={16} />
          </button>
        </section>
      )}
      {error ? <p role="alert" className="text-[13.5px] text-rose">{error}</p> : null}
    </div>
  );
}

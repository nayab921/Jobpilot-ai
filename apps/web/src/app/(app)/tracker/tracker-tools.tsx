"use client";

import { Check, Copy, MailCheck } from "lucide-react";
import { useActionState, useState, useTransition } from "react";

import { markFollowedUp, moveApplication, saveDetails, type DetailsState } from "@/app/application-actions";
import { STAGES, STAGE_LABELS, type Stage } from "@/lib/tracker";

/** Moves a card between columns. A plain select, so it works with the keyboard and screen readers. */
export function StageSelect({ jobId, stage, title }: { jobId: string; stage: Stage; title: string }) {
  const [value, setValue] = useState(stage);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1">
      <label className="sr-only" htmlFor={`stage-${jobId}`}>Stage for {title}</label>
      <select
        id={`stage-${jobId}`}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value as Stage;
          const previous = value;
          setValue(next);
          setError(null);
          start(async () => {
            const r = await moveApplication(jobId, next);
            if (!r.ok) {
              setValue(previous);
              setError(r.error);
            }
          });
        }}
        className="h-9 w-full rounded-lg border border-line bg-paper px-2.5 text-[13.5px] font-medium focus:border-green focus:outline-none disabled:opacity-60"
      >
        {STAGES.map((s) => (
          <option key={s} value={s}>{s === value ? STAGE_LABELS[s] : `Move to ${STAGE_LABELS[s]}`}</option>
        ))}
      </select>
      {error ? <p role="alert" className="text-[12.5px] text-rose">{error}</p> : null}
    </div>
  );
}

const EMPTY: DetailsState = { ok: false, error: null, savedAt: null };
const input = "h-9 w-full rounded-lg border border-line bg-paper px-2.5 text-[13.5px] focus:border-green focus:outline-none";

export function DetailsForm(props: { jobId: string; note: string; interviewAt: string; followUpOn: string; showFollowUp: boolean }) {
  const [state, action, pending] = useActionState(saveDetails.bind(null, props.jobId), EMPTY);
  return (
    <form action={action} className="flex flex-col gap-2.5">
      <div className="flex flex-col gap-1">
        <label htmlFor={`note-${props.jobId}`} className="text-[12.5px] font-medium text-ink-soft">Notes</label>
        <textarea id={`note-${props.jobId}`} name="note" defaultValue={props.note} rows={3} maxLength={2000}
          placeholder="Recruiter's name, what they asked, salary they mentioned…"
          className="w-full rounded-lg border border-line bg-paper p-2.5 text-[13.5px] focus:border-green focus:outline-none" />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`int-${props.jobId}`} className="text-[12.5px] font-medium text-ink-soft">Interview (Pakistan time)</label>
        <input id={`int-${props.jobId}`} type="datetime-local" name="interview_at" defaultValue={props.interviewAt} className={input} />
      </div>
      {props.showFollowUp ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`fu-${props.jobId}`} className="text-[12.5px] font-medium text-ink-soft">Follow up on</label>
          <input id={`fu-${props.jobId}`} type="date" name="follow_up_on" defaultValue={props.followUpOn} className={input} />
        </div>
      ) : (
        <input type="hidden" name="follow_up_on" value={props.followUpOn} />
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending}
          className="h-9 rounded-lg bg-ink px-3 text-[13px] font-semibold text-paper disabled:opacity-60">
          {pending ? "Saving…" : "Save details"}
        </button>
        <p role="status" className={state.error ? "text-[12.5px] text-rose" : "text-[12.5px] text-green-strong"}>
          {state.error ?? (state.savedAt ? "Saved" : "")}
        </p>
      </div>
    </form>
  );
}

export function FollowUpActions({ jobId, subject, body }: { jobId: string; subject: string; body: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
            setCopied(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-[13px] font-medium text-ink-soft hover:text-ink"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy e-mail"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await markFollowedUp(jobId);
              if (!r.ok) setError(r.error);
            })
          }
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber px-3 text-[13px] font-semibold text-paper disabled:opacity-60"
        >
          <MailCheck size={15} /> {pending ? "Saving…" : "I've followed up"}
        </button>
      </div>
      {error ? <p role="alert" className="text-[12.5px] text-rose">{error}</p> : null}
    </div>
  );
}

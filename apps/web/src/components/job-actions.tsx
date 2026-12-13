"use client";

import clsx from "clsx";
import { Bookmark, Eye, EyeOff } from "lucide-react";
import { useState, useTransition } from "react";

import { setJobStatus } from "@/app/actions";
import type { JobStatus } from "@/lib/types";

export function JobActions({ jobId, status }: { jobId: string; status: JobStatus | null }) {
  const [current, setCurrent] = useState(status);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function update(next: JobStatus | null) {
    const previous = current;
    setCurrent(next); // optimistic
    setError(null);
    startTransition(async () => {
      const result = await setJobStatus(jobId, next);
      if (!result.ok) {
        setCurrent(previous);
        setError(result.error);
      }
    });
  }

  const saved = current === "saved";
  const hidden = current === "hidden";
  const button =
    "inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-[14px] font-medium disabled:opacity-60";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => update(saved ? null : "saved")}
          aria-pressed={saved}
          className={clsx(
            button,
            saved ? "border-green bg-green-wash text-green-strong" : "border-line text-ink-soft hover:text-ink",
          )}
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
          {saved ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => update(hidden ? null : "hidden")}
          className={clsx(button, "border-line text-ink-soft hover:text-ink")}
        >
          {hidden ? <Eye size={16} /> : <EyeOff size={16} />}
          {hidden ? "Show again" : "Hide"}
        </button>
      </div>
      <p role="status" className="min-h-5 text-[13px] text-rose">
        {error}
      </p>
    </div>
  );
}

"use client";

import clsx from "clsx";
import { Mic, Printer } from "lucide-react";
import { useState, useTransition } from "react";

import { startMock } from "@/app/interview-actions";

/** Starts a practice session; the server redirects to it. */
export function StartMockButton({ target, label = "Start mock interview", quiet = false }: { target: string; label?: string; quiet?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const result = await startMock(target);
            if (result?.error) setError(result.error);
          })
        }
        className={clsx(
          "inline-flex h-10 w-fit items-center gap-2 rounded-lg px-4 text-[14px] font-semibold disabled:opacity-60",
          quiet
            ? "border border-green text-green-strong hover:bg-green-wash"
            : "bg-green text-white hover:bg-green-strong dark:text-paper",
        )}
      >
        <Mic size={16} /> {pending ? "Preparing questions…" : label}
      </button>
      {error ? <p role="alert" className="text-[13px] text-rose">{error}</p> : null}
    </div>
  );
}

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink"
    >
      <Printer size={16} /> Print or save as PDF
    </button>
  );
}

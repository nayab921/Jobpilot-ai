"use client";

import { AlertTriangle, Check, Copy, Download, FileDown, Printer, Sparkles } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { generateCoverLetter, type LetterResult } from "@/app/cv-actions";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

const button =
  "inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink disabled:opacity-50";

export function CvActions({ latex, fileBase }: { latex: string; fileBase: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => window.print()}
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong dark:text-paper">
        <Printer size={16} /> Save as PDF
      </button>
      <button type="button" className={button} onClick={() => download(`${fileBase}.tex`, latex, "application/x-tex")}>
        <FileDown size={16} /> LaTeX file
      </button>
    </div>
  );
}

/** Warns when the CV runs past one A4 page. */
export function OnePageCheck() {
  const [over, setOver] = useState(false);
  useEffect(() => {
    const paper = document.querySelector<HTMLElement>(".cv-print .cv-paper");
    if (!paper) return;
    const check = () => {
      const pageHeight = (297 / 25.4) * 96; // A4 height in CSS pixels
      setOver(paper.scrollHeight > pageHeight + 2);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(paper);
    document.fonts?.ready.then(check);
    return () => observer.disconnect();
  }, []);
  if (!over) return null;
  return (
    <p role="alert" className="flex gap-2 rounded-lg bg-amber-wash px-3 py-2 text-[13.5px] text-amber">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      This CV is longer than one page. Shorten some points in your master CV, or remove an older project.
    </p>
  );
}

export function CoverLetterPanel({ jobId, fileBase, aiReady }: { jobId: string; fileBase: string; aiReady: boolean }) {
  const [result, setResult] = useState<LetterResult | null>(null);
  const [letter, setLetter] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  function generate() {
    setCopied(false);
    start(async () => {
      const r = await generateCoverLetter(jobId);
      setResult(r);
      setLetter(r.letter);
    });
  }

  async function copy() {
    await navigator.clipboard.writeText(letter);
    setCopied(true);
  }

  return (
    <section aria-labelledby="letter-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="letter-title" className="font-display text-[17px] font-semibold">Cover letter</h2>
        {result ? (
          <span className="text-[12.5px] text-muted">{result.source === "ai" ? "Written with AI, fact-checked" : "Template version"}</span>
        ) : null}
      </div>
      {!result ? (
        <p className="text-[13.5px] text-ink-soft">
          {aiReady
            ? "A short letter for this job, written from your CV only. Any skill you don't have is caught and removed."
            : "AI writing isn't set up, so you'll get a clear template letter built from your CV."}
        </p>
      ) : null}
      <button type="button" onClick={generate} disabled={pending}
        className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-60">
        <Sparkles size={16} /> {pending ? "Writing…" : result ? "Write again" : "Write my cover letter"}
      </button>
      {result ? (
        <>
          {result.notes.map((n) => (
            <p key={n} role="status" className="text-[13px] text-ink-soft">{n}</p>
          ))}
          {letter ? (
            <>
              <label className="sr-only" htmlFor="letter">Cover letter text</label>
              <textarea id="letter" value={letter} onChange={(e) => setLetter(e.target.value)} rows={14}
                className="w-full rounded-lg border border-line bg-paper p-3 text-[14px] leading-relaxed focus:border-green focus:outline-none" />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} onClick={copy}>
                  {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}
                </button>
                <button type="button" className={button} onClick={() => download(`${fileBase}-cover-letter.txt`, letter, "text/plain")}>
                  <Download size={16} /> Download
                </button>
              </div>
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

"use client";

import { Check, Lightbulb, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { addProjectsToMaster, jobProjectIdeas } from "@/app/cv-actions";
import type { ProjectSuggestion } from "@/lib/cv-builder";

/** AI project ideas for this job, which the user can add to their CV. */
export function ProjectIdeasPanel({ jobId, aiReady }: { jobId: string; aiReady: boolean }) {
  const router = useRouter();
  const [ideas, setIdeas] = useState<ProjectSuggestion[] | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, startLoad] = useTransition();
  const [saving, startSave] = useTransition();

  function load() {
    setMessage(null);
    startLoad(async () => {
      const r = await jobProjectIdeas(jobId);
      if (r.ok) setIdeas(r.ideas);
      else setMessage({ ok: false, text: r.error });
    });
  }

  function add(idea: ProjectSuggestion) {
    setMessage(null);
    startSave(async () => {
      const r = await addProjectsToMaster([{ name: idea.name, note: "", tech: idea.tech, link: "", bullets: idea.bullets }]);
      if (!r.ok) return setMessage({ ok: false, text: r.error });
      setAdded((a) => new Set(a).add(idea.name));
      setMessage({ ok: true, text: "Added to your CV. Once it’s on GitHub, add the link on the Master CV page." });
      router.refresh(); // the tailored CV on the left now includes it
    });
  }

  if (!aiReady) return null;
  return (
    <section aria-labelledby="ideas-title" className="flex flex-col gap-3">
      <h2 id="ideas-title" className="flex items-center gap-2 font-display text-[17px] font-semibold">
        <Lightbulb size={17} className="text-amber" /> Project ideas for this job
      </h2>
      <p className="text-[13.5px] text-ink-soft">
        Projects that would make your CV stronger for this job. Add the ones you like; remove old ones on the Master CV page.
      </p>
      {!ideas ? (
        <button type="button" onClick={load} disabled={loading}
          className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-60">
          <Lightbulb size={16} /> {loading ? "Thinking…" : "Suggest project ideas"}
        </button>
      ) : (
        <ul className="flex flex-col gap-3">
          {ideas.map((idea) => (
            <li key={idea.name} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold">{idea.name}</p>
                  {idea.tech.length ? <p className="text-[12.5px] text-muted">{idea.tech.join(" · ")}</p> : null}
                </div>
                <button type="button" onClick={() => add(idea)} disabled={saving || added.has(idea.name)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-[13.5px] font-medium text-ink-soft hover:text-ink disabled:opacity-60">
                  {added.has(idea.name) ? <><Check size={15} /> Added</> : <><Plus size={15} /> Add to my CV</>}
                </button>
              </div>
              <ul className="mt-2 list-disc pl-5 text-[13.5px] text-ink-soft">
                {idea.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>
              {idea.why ? <p className="mt-1.5 text-[13px] text-green-strong">{idea.why}</p> : null}
            </li>
          ))}
        </ul>
      )}
      {message ? <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-[13.5px] text-green-strong" : "text-[13.5px] text-rose"}>{message.text}</p> : null}
    </section>
  );
}

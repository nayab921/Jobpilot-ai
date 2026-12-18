"use client";

import { Check, Lightbulb, Plus, Printer, Wand2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";

import { addProjectsToMaster, buildRoleCv, type RoleCvResponse } from "@/app/cv-actions";
import { CvDocument } from "@/components/cv-document";
import { TemplatePicker } from "@/components/template-picker";
import { withSuggestions } from "@/lib/cv-builder";
import type { CvTemplate, MasterCv } from "@/lib/cv-schema";

const ROLES = ["Frontend Developer", "Full Stack Developer", "AI/ML Engineer", "Backend Developer", "Python Developer"];

const button =
  "inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink disabled:opacity-50";

export function RoleCvBuilder({ master }: { master: MasterCv }) {
  const [role, setRole] = useState("");
  const [jobText, setJobText] = useState("");
  const [result, setResult] = useState<Extract<RoleCvResponse, { ok: true }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<Set<number>>(new Set());
  const [keep, setKeep] = useState<string[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [template, setTemplate] = useState<CvTemplate>(master.layout.template);
  const [building, startBuild] = useTransition();
  const [saving, startSave] = useTransition();

  const picked = useMemo(
    () => (result ? result.suggestions.filter((_, i) => chosen.has(i)).map((s) => ({ name: s.name, note: s.note, tech: s.tech, link: s.link, bullets: s.bullets })) : []),
    [result, chosen],
  );
  const cv = result ? withSuggestions(result.cv, picked, keep, master) : master;

  function build(target = role) {
    setError(null);
    setSaved(null);
    setRole(target);
    startBuild(async () => {
      const r = await buildRoleCv({ role: target, jobText });
      if (!r.ok) return setError(r.error);
      setResult(r);
      setChosen(new Set());
      setKeep(r.cv.projects.map((p) => p.name));
    });
  }

  function saveIdeas() {
    startSave(async () => {
      const r = await addProjectsToMaster(picked);
      setSaved(r.ok ? "Added to your master CV. Add the GitHub link there once it’s live." : r.error);
    });
  }

  return (
    <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex max-w-[640px] min-w-0 flex-col gap-6 print:hidden">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); build(); }}>
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-medium text-ink-soft">Role</span>
            <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={100} placeholder="Frontend Developer"
              className="h-10 rounded-lg border border-line bg-paper px-3 text-[14px] focus:border-green focus:outline-none" />
          </label>
          <div className="flex flex-wrap gap-2">
            {ROLES.map((r) => (
              <button key={r} type="button" onClick={() => build(r)} disabled={building}
                className="rounded-full border border-line px-3 py-1 text-[13px] text-ink-soft hover:border-green hover:text-green-strong disabled:opacity-50">
                {r}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[12.5px] font-medium text-ink-soft">Job description (optional, makes it fit better)</span>
            <textarea value={jobText} onChange={(e) => setJobText(e.target.value)} rows={4} maxLength={6000}
              className="rounded-lg border border-line bg-paper p-3 text-[14px] focus:border-green focus:outline-none" />
          </label>
          <button type="submit" disabled={building || role.trim().length < 2}
            className="inline-flex h-11 w-fit items-center gap-2 rounded-lg bg-green px-5 text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
            <Wand2 size={16} /> {building ? "Building your CV…" : "Build my CV"}
          </button>
          {error ? <p role="alert" className="text-[14px] text-rose">{error}</p> : null}
        </form>

        {result ? (
          <>
            <TemplatePicker value={template} onChange={setTemplate} />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => window.print()}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong dark:text-paper">
                <Printer size={16} /> Save as PDF
              </button>
            </div>
            <section aria-labelledby="role-changes">
              <h2 id="role-changes" className="mb-2 font-display text-[17px] font-semibold">What was done</h2>
              <ul className="flex flex-col gap-1.5 text-[14px] text-ink-soft">
                {[...result.changes, ...result.notes].map((c) => (
                  <li key={c} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green" aria-hidden="true" />{c}</li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="own-projects" className="flex flex-col gap-2">
              <h2 id="own-projects" className="font-display text-[17px] font-semibold">Your projects in this CV</h2>
              <p className="text-[13px] text-muted">Untick any you don&apos;t want for this role. Keep about 4 so the CV stays one page.</p>
              {master.projects.map((p) => (
                <label key={p.name} className="flex items-center gap-2 text-[14px]">
                  <input type="checkbox" className="h-4 w-4 accent-green" checked={keep.includes(p.name)}
                    onChange={(e) => setKeep((k) => (e.target.checked ? [...k, p.name] : k.filter((n) => n !== p.name)))} />
                  {p.name}
                </label>
              ))}
            </section>

            {!result.suggestions.length && result.source === "basic" ? (
              <p className="rounded-lg bg-amber-wash px-3 py-2 text-[13.5px] text-amber">
                New project ideas need AI, and it wasn&apos;t available just now (see the note above). Try “Build my CV” again later.
              </p>
            ) : null}

            {result.suggestions.length ? (
              <section aria-labelledby="ideas" className="flex flex-col gap-3">
                <div>
                  <h2 id="ideas" className="flex items-center gap-2 font-display text-[17px] font-semibold"><Lightbulb size={17} className="text-amber" /> Projects to add for this role</h2>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Tick the ones you want in this CV. Once you build one, add its GitHub link on the Master CV page.
                  </p>
                </div>
                {result.suggestions.map((s, i) => (
                  <label key={s.name} className="flex gap-3 rounded-xl border border-line bg-surface p-4">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-green" checked={chosen.has(i)}
                      onChange={(e) => setChosen((c) => { const n = new Set(c); if (e.target.checked) n.add(i); else n.delete(i); return n; })} />
                    <span className="flex min-w-0 flex-col gap-1">
                      <span className="text-[14.5px] font-semibold">{s.name}</span>
                      {s.tech.length ? <span className="text-[12.5px] text-muted">{s.tech.join(" · ")}</span> : null}
                      <span className="text-[13.5px] text-ink-soft">{s.bullets.join(" ")}</span>
                      {s.why ? <span className="text-[13px] text-green-strong">{s.why}</span> : null}
                    </span>
                  </label>
                ))}
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={button} disabled={!picked.length || saving} onClick={saveIdeas}>
                    <Plus size={16} /> {saving ? "Adding…" : "Add ticked projects to my master CV"}
                  </button>
                  {saved ? <p role="status" className="inline-flex items-center gap-1.5 text-[13.5px] text-green-strong"><Check size={15} />{saved}</p> : null}
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="print:block">
        <div className="h-[calc(297mm*0.5)] w-[calc(210mm*0.5)] overflow-hidden rounded-md shadow-[0_1px_2px_rgba(0,0,0,.08),0_8px_28px_rgba(19,32,27,.10)] sm:h-[calc(297mm*0.72)] sm:w-[calc(210mm*0.72)] print:h-auto print:w-auto print:overflow-visible print:shadow-none">
          <div className="cv-print origin-top-left scale-[0.5] sm:scale-[0.72]">
            <CvDocument cv={cv} template={template} />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { ArrowDown, ArrowUp, Check, FileUp, Plus, Sparkles, Trash2, Wand2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";

import { importMasterCvFromText, saveMasterCv, uploadCvPdf } from "@/app/cv-actions";
import { CvDocument } from "@/components/cv-document";
import { CvFrame } from "@/components/cv-frame";
import { TemplatePicker } from "@/components/template-picker";
import type { MasterCv } from "@/lib/cv-schema";

const input =
  "h-10 w-full rounded-lg border border-line bg-paper px-3 text-[14px] placeholder:text-muted focus:border-green focus:outline-none";
const area =
  "w-full rounded-lg border border-line bg-paper p-3 text-[14px] leading-relaxed placeholder:text-muted focus:border-green focus:outline-none";

function Field({ label, value, onChange, placeholder, max = 160 }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; max?: number;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
      <input className={input} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** One line per item (bullets, details, tech). */
function Lines({ label, value, onChange, rows = 3, hint }: {
  label: string; value: string[]; onChange: (v: string[]) => void; rows?: number; hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12.5px] font-medium text-ink-soft">{label}</span>
      <textarea className={area} rows={rows} value={value.join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} />
      {hint ? <span className="text-[12px] text-muted">{hint}</span> : null}
    </label>
  );
}

function ItemShell({ title, onUp, onDown, onRemove, children }: {
  title: string; onUp?: () => void; onDown?: () => void; onRemove: () => void; children: React.ReactNode;
}) {
  const btn = "inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-sunken hover:text-ink disabled:opacity-30";
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-center gap-1">
        <p className="min-w-0 flex-1 truncate text-[14px] font-medium">{title || "New item"}</p>
        <button type="button" className={btn} onClick={onUp} disabled={!onUp} aria-label={`Move ${title} up`}><ArrowUp size={15} /></button>
        <button type="button" className={btn} onClick={onDown} disabled={!onDown} aria-label={`Move ${title} down`}><ArrowDown size={15} /></button>
        <button type="button" className={btn} onClick={onRemove} aria-label={`Remove ${title}`}><Trash2 size={15} /></button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function Section({ title, hint, onAdd, addLabel, children }: {
  title: string; hint?: string; onAdd?: () => void; addLabel?: string; children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-b border-line py-6">
      <div>
        <h2 className="font-display text-[17px] font-semibold">{title}</h2>
        {hint ? <p className="mt-0.5 text-[13px] text-muted">{hint}</p> : null}
      </div>
      {children}
      {onAdd ? (
        <button type="button" onClick={onAdd}
          className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-3 text-[13.5px] font-medium text-ink-soft hover:border-green hover:text-green-strong">
          <Plus size={15} /> {addLabel}
        </button>
      ) : null}
    </section>
  );
}

function move<T>(list: T[], i: number, by: number): T[] {
  const next = [...list];
  const [item] = next.splice(i, 1);
  next.splice(i + by, 0, item);
  return next;
}

export function CvEditor({ initial, hasCvText }: { initial: MasterCv; hasCvText: boolean }) {
  const [cv, setCv] = useState<MasterCv>(initial);
  const [message, setMessage] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [saving, startSave] = useTransition();
  const [importing, startImport] = useTransition();
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof MasterCv>(key: K, value: MasterCv[K]) => setCv((c) => ({ ...c, [key]: value }));
  function update<K extends "education" | "experience" | "projects" | "skills" | "extras">(key: K, i: number, patch: Partial<MasterCv[K][number]>) {
    setCv((c) => ({ ...c, [key]: (c[key] as MasterCv[K][number][]).map((item, j) => (j === i ? { ...item, ...patch } : item)) }));
  }
  const listOps = <K extends "education" | "experience" | "projects" | "skills" | "extras">(key: K, i: number) => {
    const list = cv[key] as MasterCv[K][number][];
    return {
      onUp: i > 0 ? () => set(key, move(list, i, -1) as MasterCv[K]) : undefined,
      onDown: i < list.length - 1 ? () => set(key, move(list, i, 1) as MasterCv[K]) : undefined,
      onRemove: () => set(key, list.filter((_, j) => j !== i) as MasterCv[K]),
    };
  };

  function save() {
    setMessage(null);
    const clean: MasterCv = {
      ...cv,
      education: cv.education.map((e) => ({ ...e, details: e.details.filter((d) => d.trim()) })),
      experience: cv.experience.map((x) => ({ ...x, bullets: x.bullets.filter((b) => b.trim()) })),
      projects: cv.projects.map((p) => ({ ...p, bullets: p.bullets.filter((b) => b.trim()), tech: p.tech.filter((t) => t.trim()) })),
      skills: cv.skills.map((g) => ({ ...g, items: g.items.filter((t) => t.trim()) })),
    };
    startSave(async () => {
      const r = await saveMasterCv(JSON.stringify(clean));
      setMessage(r.ok ? { tone: "ok", text: "Saved. Tailored CVs now use this version." } : { tone: "error", text: r.error });
    });
  }

  function importCv() {
    setMessage(null);
    startImport(async () => {
      const r = await importMasterCvFromText();
      if (r.ok) {
        setCv(r.cv);
        setMessage({ tone: "info", text: "Filled from your CV text. Check every section, fix anything wrong, then save." });
      } else setMessage({ tone: "error", text: r.error });
    });
  }

  function uploadPdf(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const form = new FormData();
    form.set("file", file);
    startUpload(async () => {
      const r = await uploadCvPdf(form);
      if (fileRef.current) fileRef.current.value = "";
      if (!r.ok) return setMessage({ tone: "error", text: r.error });
      setCv(r.cv);
      setMessage(
        r.saved
          ? { tone: "ok", text: "Read your PDF and saved your master CV and profile. Check each section; fix anything and save again." }
          : { tone: "info", text: "Read your PDF and updated your profile. The CV below now comes from the PDF: check it, then save to replace your old one." },
      );
    });
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      <div className="min-w-0">
        <div className="flex flex-col gap-3 border-b border-line pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" id="cv-pdf"
              aria-label="Upload your CV as a PDF" onChange={(e) => uploadPdf(e.target.files?.[0])} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
              <FileUp size={16} /> {uploading ? "Reading your PDF…" : "Upload CV PDF"}
            </button>
            <button type="button" onClick={importCv} disabled={!hasCvText || importing}
              title={hasCvText ? undefined : "Paste your CV text on the Profile page first"}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-green px-3.5 text-[14px] font-medium text-green-strong hover:bg-green-wash disabled:opacity-50">
              <Sparkles size={16} /> {importing ? "Reading your CV…" : "Fill from my CV text"}
            </button>
            <Link href="/cv/role"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink">
              <Wand2 size={16} /> Make a CV for a role
            </Link>
          </div>
          <p className="text-[13px] text-muted">Upload your CV once: AI fills every section here and your profile (name, skills) for you.</p>
        </div>

        <details className="group mt-6 rounded-xl border border-line bg-surface xl:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[14px] font-semibold">
            Preview my CV
            <span className="text-[13px] font-normal text-muted group-open:hidden">Show</span>
            <span className="hidden text-[13px] font-normal text-muted group-open:inline">Hide</span>
          </summary>
          <div className="px-4 pb-4">
            <CvFrame max={0.68}>
              <CvDocument cv={cv} />
            </CvFrame>
          </div>
        </details>

        <Section title="Design" hint="Free templates. Your section order and headings stay as in your own CV.">
          <TemplatePicker value={cv.layout.template} onChange={(t) => set("layout", { ...cv.layout, template: t })} />
        </Section>

        <Section title="Contact" hint="Shown at the top of every CV.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Full name" value={cv.contact.name} onChange={(v) => set("contact", { ...cv.contact, name: v })} max={120} />
            <Field label="E-mail" value={cv.contact.email} onChange={(v) => set("contact", { ...cv.contact, email: v })} max={254} />
            <Field label="Phone" value={cv.contact.phone} onChange={(v) => set("contact", { ...cv.contact, phone: v })} max={40} />
            <Field label="Location" value={cv.contact.location} onChange={(v) => set("contact", { ...cv.contact, location: v })} max={120} />
          </div>
          {cv.contact.links.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
              <Field label="Link text" value={l.label} max={40} placeholder="github.com/you"
                onChange={(v) => set("contact", { ...cv.contact, links: cv.contact.links.map((x, j) => (j === i ? { ...x, label: v } : x)) })} />
              <Field label="URL" value={l.url} max={300} placeholder="https://github.com/you"
                onChange={(v) => set("contact", { ...cv.contact, links: cv.contact.links.map((x, j) => (j === i ? { ...x, url: v } : x)) })} />
              <button type="button" aria-label="Remove link" onClick={() => set("contact", { ...cv.contact, links: cv.contact.links.filter((_, j) => j !== i) })}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><Trash2 size={15} /></button>
            </div>
          ))}
          {cv.contact.links.length < 5 ? (
            <button type="button" onClick={() => set("contact", { ...cv.contact, links: [...cv.contact.links, { label: "", url: "https://" }] })}
              className="inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-dashed border-line-strong px-3 text-[13.5px] font-medium text-ink-soft hover:text-green-strong">
              <Plus size={15} /> Add a link
            </button>
          ) : null}
        </Section>

        <Section title="Summary" hint="Write {company} where the company's name should go; each tailored CV fills it in.">
          <textarea aria-label="Summary" className={area} rows={4} maxLength={900} value={cv.summary} onChange={(e) => set("summary", e.target.value)} />
        </Section>

        <Section title="Education" onAdd={() => set("education", [...cv.education, { school: "", degree: "", location: "", dates: "", details: [] }])} addLabel="Add education">
          {cv.education.map((e, i) => (
            <ItemShell key={i} title={e.school} {...listOps("education", i)}>
              <Field label="School" value={e.school} onChange={(v) => update("education", i, { school: v })} />
              <Field label="Degree" value={e.degree} onChange={(v) => update("education", i, { degree: v })} />
              <Field label="Location" value={e.location} onChange={(v) => update("education", i, { location: v })} max={120} />
              <Field label="Dates" value={e.dates} onChange={(v) => update("education", i, { dates: v })} max={60} placeholder="Sep 2022 – June 2026" />
              <div className="sm:col-span-2"><Lines label="Details (one per line)" value={e.details} rows={2} onChange={(v) => update("education", i, { details: v })} /></div>
            </ItemShell>
          ))}
        </Section>

        <Section title="Skills" hint="Groups like “Frontend Development”. Items separated by commas." onAdd={() => set("skills", [...cv.skills, { group: "", items: [] }])} addLabel="Add a skill group">
          {cv.skills.map((g, i) => (
            <ItemShell key={i} title={g.group} {...listOps("skills", i)}>
              <Field label="Group name" value={g.group} max={60} onChange={(v) => update("skills", i, { group: v })} />
              <label className="flex flex-col gap-1">
                <span className="text-[12.5px] font-medium text-ink-soft">Skills</span>
                <input className={input} value={g.items.join(", ")} onChange={(e) => update("skills", i, { items: e.target.value.split(",").map((s) => s.trimStart()) })} />
              </label>
            </ItemShell>
          ))}
        </Section>

        <Section title="Projects" hint="Add all of them. Each tailored CV keeps the 4 most relevant." onAdd={() => set("projects", [...cv.projects, { name: "", note: "", tech: [], link: "", bullets: [] }])} addLabel="Add a project">
          {cv.projects.map((p, i) => (
            <ItemShell key={i} title={p.name} {...listOps("projects", i)}>
              <Field label="Project name" value={p.name} onChange={(v) => update("projects", i, { name: v })} />
              <Field label="Award or label (optional)" value={p.note} max={80} placeholder="3rd Position in Dept." onChange={(v) => update("projects", i, { note: v })} />
              <label className="flex flex-col gap-1">
                <span className="text-[12.5px] font-medium text-ink-soft">Tech (comma separated)</span>
                <input className={input} value={p.tech.join(", ")} onChange={(e) => update("projects", i, { tech: e.target.value.split(",").map((s) => s.trimStart()) })} />
              </label>
              <Field label="Link (optional)" value={p.link} max={300} placeholder="https://github.com/you/project" onChange={(v) => update("projects", i, { link: v })} />
              <div className="sm:col-span-2"><Lines label="What you did (one point per line)" value={p.bullets} onChange={(v) => update("projects", i, { bullets: v })} hint="Up to 4 points. Start with a verb; include real results." /></div>
            </ItemShell>
          ))}
        </Section>

        <Section title="Experience" onAdd={() => set("experience", [...cv.experience, { role: "", org: "", location: "", dates: "", bullets: [] }])} addLabel="Add experience">
          {cv.experience.map((x, i) => (
            <ItemShell key={i} title={x.role} {...listOps("experience", i)}>
              <Field label="Role" value={x.role} onChange={(v) => update("experience", i, { role: v })} />
              <Field label="Organisation" value={x.org} onChange={(v) => update("experience", i, { org: v })} />
              <Field label="Location" value={x.location} max={120} onChange={(v) => update("experience", i, { location: v })} />
              <Field label="Dates" value={x.dates} max={60} onChange={(v) => update("experience", i, { dates: v })} />
              <div className="sm:col-span-2"><Lines label="What you did (one point per line)" value={x.bullets} onChange={(v) => update("experience", i, { bullets: v })} /></div>
            </ItemShell>
          ))}
        </Section>

        <Section title="Leadership and activities" onAdd={() => set("extras", [...cv.extras, { title: "", text: "" }])} addLabel="Add an activity">
          <Field label="Section title" value={cv.extrasTitle} max={60} onChange={(v) => set("extrasTitle", v)} />
          {cv.extras.map((x, i) => (
            <ItemShell key={i} title={x.title} {...listOps("extras", i)}>
              <Field label="Title" value={x.title} max={120} onChange={(v) => update("extras", i, { title: v })} />
              <Field label="Details" value={x.text} max={300} onChange={(v) => update("extras", i, { text: v })} />
            </ItemShell>
          ))}
        </Section>

        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-0 z-10 flex flex-wrap items-center gap-4 border-t border-line bg-paper/95 py-4 backdrop-blur">
          <button type="button" onClick={save} disabled={saving}
            className="h-11 rounded-lg bg-green px-6 text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
            {saving ? "Saving…" : "Save master CV"}
          </button>
          {message ? (
            <p role={message.tone === "error" ? "alert" : "status"}
              className={message.tone === "error" ? "text-[14px] text-rose" : "inline-flex items-center gap-1.5 text-[14px] text-green-strong"}>
              {message.tone === "ok" ? <Check size={16} /> : null}
              {message.text}
            </p>
          ) : null}
        </div>
      </div>

      <aside className="hidden xl:block" aria-label="Preview">
        <div className="sticky top-6">
          <p className="mb-2 text-[13px] font-medium text-muted">Preview</p>
          <CvFrame max={0.68}>
            <CvDocument cv={cv} />
          </CvFrame>
        </div>
      </aside>
    </div>
  );
}

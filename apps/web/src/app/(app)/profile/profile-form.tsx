"use client";

import clsx from "clsx";
import { Check, FileUp, Plus, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useRef, useState, useTransition } from "react";

import { saveProfile, type ProfileState } from "@/app/actions";
import { uploadCvPdf } from "@/app/cv-actions";
import { FIELD_LABELS, LEVEL_LABELS } from "@/lib/format";
import type { Profile } from "@/lib/match";
import { SKILL_NAMES } from "@/lib/skills";
import { FIELDS, LEVELS, type Field, type Level } from "@/lib/types";

const INITIAL: ProfileState = { ok: false, error: null, savedAt: null };

const chip = (on: boolean) =>
  clsx(
    "rounded-full border px-3 py-1 text-[13px] font-medium",
    on ? "border-green bg-green text-white dark:text-paper" : "border-line bg-surface text-ink-soft hover:text-ink",
  );

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b border-line py-7 md:grid-cols-[220px_1fr] md:gap-10">
      <div>
        <h2 className="font-display text-[17px] font-semibold">{title}</h2>
        {hint ? <p className="mt-1 text-[13.5px] text-muted">{hint}</p> : null}
      </div>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </section>
  );
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveProfile, INITIAL);
  const [skills, setSkills] = useState<string[]>(profile.skills);
  const [fields, setFields] = useState<Field[]>(profile.fields);
  const [levels, setLevels] = useState<Level[]>(profile.levels);
  const [custom, setCustom] = useState("");
  const [upload, setUpload] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  function uploadPdf(file: File | undefined) {
    if (!file) return;
    setUpload(null);
    const form = new FormData();
    form.set("file", file);
    form.set("replace", "1");
    startUpload(async () => {
      const r = await uploadCvPdf(form);
      if (fileRef.current) fileRef.current.value = "";
      if (!r.ok) return setUpload({ ok: false, text: r.error });
      // The server filled the profile, master CV and Autopilot's source; reload so every field shows it.
      window.location.reload();
    });
  }

  function addCustom() {
    const value = custom.trim().slice(0, 40);
    if (value && !skills.some((s) => s.toLowerCase() === value.toLowerCase())) setSkills([...skills, value]);
    setCustom("");
  }

  const extraSkills = skills.filter((s) => !SKILL_NAMES.includes(s));

  return (
    <form action={action} className="flex flex-col">
      {skills.map((s) => (
        <input key={s} type="hidden" name="skills" value={s} />
      ))}
      {fields.map((f) => (
        <input key={f} type="hidden" name="fields" value={f} />
      ))}
      {levels.map((l) => (
        <input key={l} type="hidden" name="levels" value={l} />
      ))}

      <Section title="About you" hint="Used later for your tailored CV and cover letters.">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-medium">Full name</span>
          <input name="full_name" defaultValue={profile.full_name ?? ""} maxLength={120}
            className="h-11 rounded-lg border border-line bg-paper px-3 text-[15px] focus:border-green focus:outline-none" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-medium">Headline</span>
          <input name="headline" defaultValue={profile.headline ?? ""} maxLength={200}
            placeholder="e.g. Frontend developer (React, Next.js) building AI apps"
            className="h-11 rounded-lg border border-line bg-paper px-3 text-[15px] placeholder:text-muted focus:border-green focus:outline-none" />
        </label>
      </Section>

      <Section title="Your CV" hint="Upload your CV as a PDF. It fills your name, skills, Master CV and Autopilot in one go.">
        <input type="hidden" name="cv_text" value={profile.cv_text ?? ""} />
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" id="profile-cv-pdf"
          aria-label="Upload your CV as a PDF" onChange={(e) => uploadPdf(e.target.files?.[0])} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
            <FileUp size={16} /> {uploading ? "Reading your PDF…" : profile.cv_text ? "Upload a new CV PDF" : "Upload CV PDF"}
          </button>
          {profile.cv_text ? (
            <span className="inline-flex items-center gap-1.5 text-[13px] text-green-strong"><Check size={15} /> CV on file</span>
          ) : null}
          <Link href="/cv" className="text-[13px] font-medium text-muted hover:text-ink">See it in Master CV</Link>
        </div>
        {upload ? <p role={upload.ok ? "status" : "alert"} className={upload.ok ? "text-[13.5px] text-green-strong" : "text-[13.5px] text-rose"}>{upload.text}</p> : null}
      </Section>

      <Section title="Skills" hint="The match score compares these with the skills each job asks for.">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Skills">
          {SKILL_NAMES.map((s) => (
            <button key={s} type="button" aria-pressed={skills.includes(s)} className={chip(skills.includes(s))}
              onClick={() => setSkills(toggle(skills, s))}>
              {s}
            </button>
          ))}
        </div>
        {extraSkills.length ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="Your own skills">
            {extraSkills.map((s) => (
              <li key={s} className="inline-flex items-center gap-1 rounded-full bg-green-wash py-1 pr-1.5 pl-3 text-[13px] font-medium text-green-strong">
                {s}
                <button type="button" aria-label={`Remove ${s}`} onClick={() => setSkills(skills.filter((x) => x !== s))}
                  className="rounded-full p-0.5 hover:bg-green/15">
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex max-w-md gap-2">
          <label className="flex-1">
            <span className="sr-only">Add another skill</span>
            <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }}
              placeholder="Another skill, e.g. Figma"
              className="h-10 w-full rounded-lg border border-line bg-paper px-3 text-[14px] placeholder:text-muted focus:border-green focus:outline-none" />
          </label>
          <button type="button" onClick={addCustom}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-[14px] font-medium text-ink-soft hover:text-ink">
            <Plus size={15} /> Add
          </button>
        </div>
      </Section>

      <Section title="Fields" hint="Jobs in these fields score higher.">
        <div className="flex flex-wrap gap-1.5">
          {FIELDS.filter((f) => f !== "general").map((f) => (
            <button key={f} type="button" aria-pressed={fields.includes(f)} className={chip(fields.includes(f))}
              onClick={() => setFields(toggle(fields, f))}>
              {FIELD_LABELS[f]}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Experience levels" hint="The levels you want to apply for.">
        <div className="flex flex-wrap gap-1.5">
          {LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={levels.includes(l)} className={chip(levels.includes(l))}
              onClick={() => setLevels(toggle(levels, l))}>
              {LEVEL_LABELS[l]}
            </button>
          ))}
        </div>
      </Section>

      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-0 flex flex-wrap items-center gap-4 border-t border-line bg-paper/95 py-4 backdrop-blur">
        <button type="submit" disabled={pending}
          className="h-11 rounded-lg bg-green px-6 text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper">
          {pending ? "Saving…" : "Save profile"}
        </button>
        {state.error ? <p role="alert" className="text-[14px] text-rose">{state.error}</p> : null}
        {state.ok && !pending ? (
          <p role="status" className="inline-flex items-center gap-1.5 text-[14px] text-green-strong">
            <Check size={16} /> Saved. Match scores are updated.
          </p>
        ) : null}
        <span className="ml-auto text-[13px] text-muted">{skills.length} skills, {fields.length} fields</span>
      </div>
    </form>
  );
}

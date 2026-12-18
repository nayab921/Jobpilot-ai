"use server";

import { revalidatePath } from "next/cache";

import { cleanLetter, coverLetterPrompt, templateLetter } from "@/lib/cover-letter";
import {
  IMPORT_SYSTEM,
  applyRoleCv,
  asIdea,
  baseRoleCv,
  profileFromCv,
  repairImportedCv,
  roleCvPrompt,
  tidyPdfText,
  type ProjectSuggestion,
  type RoleCvResult,
} from "@/lib/cv-builder";
import { ProjectSchema, parseMasterCv, type MasterCv } from "@/lib/cv-schema";
import { isDemoMode } from "@/lib/config";
import { getJob, getMasterCv, getProfile, takeAiQuota } from "@/lib/data";
import { demoMasterCv, demoProfile } from "@/lib/demo";
import { AiError, aiConfigured, groqChat } from "@/lib/groq";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tailorCv, unsupportedSkills } from "@/lib/tailor";

export type SaveCvResult = { ok: true } | { ok: false; error: string };

/** Saves the master CV after validating every field (shape, lengths, http(s)-only links). */
export async function saveMasterCv(json: string): Promise<SaveCvResult> {
  if (typeof json !== "string" || json.length > 80_000) return { ok: false, error: "That CV is too large to save." };
  let input: unknown;
  try {
    input = JSON.parse(json);
  } catch {
    return { ok: false, error: "Couldn't read the CV data. Reload the page and try again." };
  }
  const parsed = parseMasterCv(input);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  if (isDemoMode()) {
    demoMasterCv.value = parsed.cv;
  } else {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return { ok: false, error: "Your session has ended. Sign in again." };
    const { error } = await supabase
      .from("profiles")
      .upsert({ user_id: userId, master_cv: parsed.cv, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return { ok: false, error: "Couldn't save your CV. Try again." };
  }
  revalidatePath("/cv");
  return { ok: true };
}

export type ImportResult = { ok: true; cv: MasterCv } | { ok: false; error: string };

/** Fills the master CV editor from the CV text saved in the profile. The user reviews it before saving. */
export async function importMasterCvFromText(): Promise<ImportResult> {
  const profile = await getProfile();
  const text = profile?.cv_text?.trim();
  if (!text) return { ok: false, error: "Paste your CV text on the Profile page first." };
  if (!aiConfigured()) return { ok: false, error: "Importing needs AI, which isn't set up (GROQ_API_KEY). Fill the sections by hand." };
  if (!(await takeAiQuota())) return { ok: false, error: "You've used today's AI requests. Try again tomorrow." };
  return cvFromText(text);
}

async function cvFromText(text: string): Promise<ImportResult> {
  try {
    const raw = await groqChat({ system: IMPORT_SYSTEM, user: `<cv>\n${text.slice(0, 15000)}\n</cv>`, json: true, maxTokens: 3500, temperature: 0 });
    const parsed = parseMasterCv(repairImportedCv(JSON.parse(raw)));
    if (!parsed.ok) return { ok: false, error: `The AI result didn't fit the CV format (${parsed.error}). Try again or fill it in by hand.` };
    return { ok: true, cv: parsed.cv };
  } catch (err) {
    return { ok: false, error: err instanceof AiError ? err.message : "Couldn't read the CV. Try again." };
  }
}

const MAX_PDF_BYTES = 3 * 1024 * 1024;

export type UploadResult = { ok: true; cv: MasterCv; saved: boolean } | { ok: false; error: string };

/**
 * Reads an uploaded CV PDF and fills everything from it: the master CV, and the profile (name, headline,
 * skills, CV text). A first master CV is saved straight away; an existing one is only replaced in the
 * editor, so the user can compare before saving over it.
 */
export async function uploadCvPdf(form: FormData): Promise<UploadResult> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose your CV as a PDF file." };
  if (file.size > MAX_PDF_BYTES) return { ok: false, error: "That PDF is over 3 MB. Export a smaller one and try again." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") return { ok: false, error: "That file isn't a PDF." };

  let text: string;
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    const result = await extractText(pdf, { mergePages: true });
    text = tidyPdfText(Array.isArray(result.text) ? result.text.join("\n") : result.text);
  } catch {
    return { ok: false, error: "Couldn't open that PDF. Try exporting it again from Word or Overleaf." };
  }
  if (text.length < 80) {
    return { ok: false, error: "This PDF has no readable text (it may be a scanned image). Upload the PDF exported from Word, Google Docs or Overleaf." };
  }

  if (!aiConfigured()) return { ok: false, error: "Reading a CV needs AI, which isn't set up (GROQ_API_KEY)." };
  if (!(await takeAiQuota())) return { ok: false, error: "You've used today's AI requests. Try again tomorrow." };
  const imported = await cvFromText(text);
  if (!imported.ok) return imported;

  // From the Profile page the upload replaces everything; from the editor, an existing CV waits for "Save".
  const replace = form.get("replace") === "1";
  const [current, profile] = await Promise.all([getMasterCv(), getProfile()]);
  const existing = replace ? null : current;
  if (replace && current) imported.cv.layout = { ...imported.cv.layout, template: current.layout.template };
  const learned = profileFromCv(imported.cv, profile, text);
  let saved = false;
  if (isDemoMode()) {
    demoProfile.value = { ...demoProfile.value, ...learned };
    if (!existing) {
      demoMasterCv.value = imported.cv;
      saved = true;
    }
  } else {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return { ok: false, error: "Your session has ended. Sign in again." };
    const row = { user_id: userId, ...learned, ...(existing ? {} : { master_cv: imported.cv }), updated_at: new Date().toISOString() };
    const { error } = await supabase.from("profiles").upsert(row, { onConflict: "user_id" });
    if (error) return { ok: false, error: "Read your CV, but couldn't save it. Try again." };
    saved = !existing;
  }
  revalidatePath("/", "layout");
  return { ok: true, cv: imported.cv, saved };
}

export type RoleCvResponse = ({ ok: true; source: "ai" | "basic" } & RoleCvResult) | { ok: false; error: string };

/** A CV for a target role, built from the master CV. Facts stay the same; AI may add project ideas. */
export async function buildRoleCv(input: { role: string; jobText?: string }): Promise<RoleCvResponse> {
  const role = String(input?.role ?? "").trim().slice(0, 100);
  const jobText = String(input?.jobText ?? "").trim().slice(0, 6000);
  if (role.length < 2) return { ok: false, error: "Write the role you want, like “Frontend Developer”." };
  const master = await getMasterCv();
  if (!master) return { ok: false, error: "Add your master CV first (upload your CV PDF on the Master CV page)." };

  const basic = (note: string): RoleCvResponse => ({ ok: true, source: "basic", ...baseRoleCv(master, role, jobText), notes: [note] });
  if (!aiConfigured()) return basic("AI isn't set up, so your CV was ordered for the role without AI.");
  if (!(await takeAiQuota())) return basic("You've used today's AI requests, so this version was made without AI.");
  try {
    const raw = await groqChat({ ...roleCvPrompt(master, role, jobText), json: true, maxTokens: 1800 });
    return { ok: true, source: "ai", ...applyRoleCv(master, role, jobText, JSON.parse(raw)) };
  } catch (err) {
    return basic(`${err instanceof AiError ? err.message : "The AI couldn't build it."} Showing the version made without AI.`);
  }
}

export type IdeasResult = { ok: true; ideas: ProjectSuggestion[] } | { ok: false; error: string };

/** Project ideas that would make the CV stronger for one job. They are suggestions; nothing is saved. */
export async function jobProjectIdeas(jobId: string): Promise<IdeasResult> {
  const [job, master] = await Promise.all([getJob(String(jobId).slice(0, 64)), getMasterCv()]);
  if (!job) return { ok: false, error: "This job is no longer available." };
  if (!master) return { ok: false, error: "Add your master CV first." };
  if (!aiConfigured()) return { ok: false, error: "Project ideas need AI, which isn't set up (GROQ_API_KEY)." };
  if (!(await takeAiQuota())) return { ok: false, error: "You've used today's AI requests. Try again tomorrow." };
  const jobText = [`Company: ${job.company}`, `Skills: ${job.skills.join(", ")}`, job.description ?? ""].join("\n");
  try {
    const raw = await groqChat({ ...roleCvPrompt(master, job.title, jobText), json: true, maxTokens: 1800 });
    const { suggestions } = applyRoleCv(master, job.title, jobText, JSON.parse(raw));
    if (!suggestions.length) return { ok: false, error: "The AI didn't suggest anything new. Try again." };
    return { ok: true, ideas: suggestions };
  } catch (err) {
    return { ok: false, error: err instanceof AiError ? err.message : "Couldn't get ideas. Try again." };
  }
}

/** Adds chosen project ideas to the master CV. */
export async function addProjectsToMaster(projects: unknown): Promise<SaveCvResult> {
  const master = await getMasterCv();
  if (!master) return { ok: false, error: "Add your master CV first." };
  const list = (Array.isArray(projects) ? projects : []).slice(0, 3).map((p) => ProjectSchema.safeParse(p));
  if (!list.length || list.some((r) => !r.success)) return { ok: false, error: "Those projects aren't valid." };
  const fresh = list.map((r) => asIdea(r.data!)).filter((p) => !master.projects.some((m) => m.name.toLowerCase() === p.name.toLowerCase()));
  if (master.projects.length + fresh.length > 10) return { ok: false, error: "Your master CV already has 10 projects. Remove an old one first." };
  return saveMasterCv(JSON.stringify({ ...master, projects: [...fresh, ...master.projects] }));
}

export type LetterResult = {
  ok: boolean;
  letter: string;
  source: "ai" | "template";
  notes: string[];
};

/** Writes a cover letter for one job. AI when available; the template otherwise or whenever the AI strays. */
export async function generateCoverLetter(jobId: string): Promise<LetterResult> {
  const [job, master] = await Promise.all([getJob(String(jobId).slice(0, 64)), getMasterCv()]);
  if (!job || !master) {
    return { ok: false, letter: "", source: "template", notes: ["Add your master CV first, then try again."] };
  }
  const tailored = tailorCv(master, job);
  const fallback = templateLetter(tailored.cv, job, tailored.matchedSkills);

  if (!aiConfigured()) {
    return { ok: true, letter: fallback, source: "template", notes: ["Written from a template: AI writing isn't set up yet."] };
  }
  if (!(await takeAiQuota())) {
    return { ok: true, letter: fallback, source: "template", notes: ["You've used today's AI requests, so this is the template version."] };
  }

  try {
    let letter = cleanLetter(await groqChat({ ...coverLetterPrompt(tailored.cv, job), maxTokens: 900 }));
    let invented = unsupportedSkills(letter, master);
    if (invented.length) {
      // One retry that names the skills to leave out; then fall back rather than show a false claim.
      letter = cleanLetter(await groqChat({ ...coverLetterPrompt(tailored.cv, job, invented), maxTokens: 900 }));
      invented = unsupportedSkills(letter, master);
    }
    if (invented.length) {
      return {
        ok: true,
        letter: fallback,
        source: "template",
        notes: [`The AI mentioned skills that aren't in your CV (${invented.join(", ")}), so here's the safe template version.`],
      };
    }
    return { ok: true, letter, source: "ai", notes: ["Checked: it only mentions skills from your CV. Read it once before sending."] };
  } catch (err) {
    const reason = err instanceof AiError ? err.message : "The AI couldn't write the letter.";
    return { ok: true, letter: fallback, source: "template", notes: [`${reason} Showing the template version.`] };
  }
}

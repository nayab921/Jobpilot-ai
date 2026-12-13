"use server";

import { revalidatePath } from "next/cache";

import { AI_KEYS, QUESTIONS, answersPrompt, sanitizeAnswers, templateAnswers } from "@/lib/answers";
import { isDemoMode } from "@/lib/config";
import { getApplication, getJob, getMasterCv, takeAiQuota } from "@/lib/data";
import { demoApps, demoSetStatus, demoStatus } from "@/lib/demo";
import { AiError, aiConfigured, groqChat } from "@/lib/groq";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { tailorCv, unsupportedSkills } from "@/lib/tailor";
import { FOLLOW_UP_AFTER_DAYS, addDays, isStage, stagePatch, todayPk, type Answers, type Stage } from "@/lib/tracker";

export type AppResult = { ok: true } | { ok: false; error: string };

type Patch = {
  status?: Stage;
  applied_at?: string | null;
  interview_at?: string | null;
  follow_up_on?: string | null;
  note?: string | null;
  cover_letter?: string | null;
  answers?: Answers;
};

function validJobId(jobId: unknown): jobId is string {
  return typeof jobId === "string" && jobId.length <= 64 && /^[0-9a-f-]+$/i.test(jobId);
}

function refresh(jobId: string) {
  revalidatePath("/", "layout"); // the sidebar shows the follow-up count on every page
  revalidatePath("/tracker");
  revalidatePath(`/apply/${jobId}`);
}

/**
 * Writes tracker fields for one job. A job that isn't tracked yet starts as "saved".
 * Every value is validated by the caller; RLS makes sure the row belongs to the signed-in user.
 */
async function write(jobId: string, patch: Patch): Promise<AppResult> {
  if (isDemoMode()) {
    const current = demoApps.get(jobId);
    const { status, ...details } = patch;
    demoApps.set(jobId, {
      applied_at: null, interview_at: null, follow_up_on: null, note: null, cover_letter: null, answers: {},
      ...current,
      ...details,
      updated_at: new Date().toISOString(),
    });
    const existing = demoStatus.get(jobId);
    demoSetStatus(jobId, status ?? (isStage(existing) ? existing : "saved"));
    return { ok: true };
  }

  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "Your session has ended. Sign in again." };

  const { data: existing } = await supabase.from("job_status").select("status").eq("job_id", jobId).maybeSingle();
  const updated_at = new Date().toISOString();
  const { error } = existing
    ? await supabase
        .from("job_status")
        .update({ ...patch, ...(patch.status ? {} : isStage(existing.status) ? {} : { status: "saved" }), updated_at })
        .eq("job_id", jobId)
        .eq("user_id", userId)
    : await supabase.from("job_status").insert({ user_id: userId, job_id: jobId, status: "saved", ...patch, updated_at });
  if (error) return { ok: false, error: "Couldn't save that. Check your connection and try again." };
  return { ok: true };
}

/** Moves a job to another tracker stage, setting the applied date and follow-up when needed. */
export async function moveApplication(jobId: string, stage: Stage): Promise<AppResult> {
  if (!validJobId(jobId) || !isStage(stage)) return { ok: false, error: "That change isn't valid." };
  const current = await getApplication(jobId);
  const result = await write(jobId, stagePatch(current, stage));
  if (result.ok) refresh(jobId);
  return result;
}

function cleanLetterInput(letter: unknown): string | null {
  if (typeof letter !== "string") return null;
  const text = letter.replace(/\r\n/g, "\n").trim();
  return text ? text.slice(0, 4000) : null;
}

/** Saves the cover letter and form answers of an application pack. */
export async function savePack(jobId: string, pack: { coverLetter: string; answers: Answers }): Promise<AppResult> {
  if (!validJobId(jobId)) return { ok: false, error: "That job ID isn't valid." };
  const result = await write(jobId, { cover_letter: cleanLetterInput(pack?.coverLetter), answers: sanitizeAnswers(pack?.answers) });
  if (result.ok) refresh(jobId);
  return result;
}

/** Saves the pack and marks the job as applied. The user submits on the job site themselves. */
export async function markApplied(jobId: string, pack: { coverLetter: string; answers: Answers }): Promise<AppResult> {
  const saved = await savePack(jobId, pack);
  if (!saved.ok) return saved;
  return moveApplication(jobId, "applied");
}

/** Records that the user sent a follow-up: the next reminder comes a week later. */
export async function markFollowedUp(jobId: string): Promise<AppResult> {
  if (!validJobId(jobId)) return { ok: false, error: "That job ID isn't valid." };
  const result = await write(jobId, { follow_up_on: addDays(todayPk(), FOLLOW_UP_AFTER_DAYS) });
  if (result.ok) refresh(jobId);
  return result;
}

export type DetailsState = { ok: boolean; error: string | null; savedAt: number | null };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Notes, interview time and follow-up date from the tracker card. Times are entered in Pakistan time. */
export async function saveDetails(jobId: string, _prev: DetailsState, form: FormData): Promise<DetailsState> {
  if (!validJobId(jobId)) return { ok: false, error: "That job ID isn't valid.", savedAt: null };
  const note = String(form.get("note") ?? "").trim().slice(0, 2000) || null;
  const interview = String(form.get("interview_at") ?? "");
  const followUp = String(form.get("follow_up_on") ?? "");
  if (interview && !DATETIME.test(interview)) return { ok: false, error: "Enter the interview date and time.", savedAt: null };
  if (followUp && !DATE.test(followUp)) return { ok: false, error: "Enter a valid follow-up date.", savedAt: null };
  const interviewAt = interview ? new Date(`${interview}:00+05:00`) : null;
  if (interviewAt && Number.isNaN(interviewAt.getTime())) return { ok: false, error: "That interview date isn't valid.", savedAt: null };

  const result = await write(jobId, {
    note,
    interview_at: interviewAt ? interviewAt.toISOString() : null,
    follow_up_on: followUp || null,
  });
  if (!result.ok) return { ok: false, error: result.error, savedAt: null };
  refresh(jobId);
  return { ok: true, error: null, savedAt: Date.now() };
}

export type AnswersResult = { ok: boolean; answers: Answers; source: "ai" | "template"; notes: string[] };

/** Answers to common form questions. AI rewrites the open ones when available; anything it invents is rejected. */
export async function writeAnswers(jobId: string): Promise<AnswersResult> {
  const [job, master] = await Promise.all([getJob(String(jobId).slice(0, 64)), getMasterCv()]);
  if (!job || !master) return { ok: false, answers: {}, source: "template", notes: ["Add your master CV first, then try again."] };
  const tailored = tailorCv(master, job);
  const template: Answers = templateAnswers(tailored.cv, job, tailored.matchedSkills);

  if (!aiConfigured()) {
    return { ok: true, answers: template, source: "template", notes: ["Written from your CV with templates: AI writing isn't set up."] };
  }
  if (!(await takeAiQuota())) {
    return { ok: true, answers: template, source: "template", notes: ["You've used today's AI requests, so these are template answers."] };
  }
  try {
    const raw = await groqChat({ ...answersPrompt(tailored.cv, job), json: true, maxTokens: 1200 });
    const ai = sanitizeAnswers(JSON.parse(raw));
    const kept: Answers = { ...template };
    const rejected: string[] = [];
    for (const key of AI_KEYS) {
      const text = ai[key];
      if (!text) continue;
      const invented = unsupportedSkills(text, master);
      if (invented.length) rejected.push(`${QUESTIONS.find((q) => q.key === key)?.label} (${invented.join(", ")})`);
      else kept[key] = text;
    }
    const notes = rejected.length
      ? [`Kept the template for: ${rejected.join("; ")}, because the AI mentioned skills that aren't in your CV.`]
      : ["Checked: the answers only mention skills from your CV. Read them once before pasting."];
    return { ok: true, answers: kept, source: "ai", notes };
  } catch (err) {
    const reason = err instanceof AiError ? err.message : "The AI couldn't write the answers.";
    return { ok: true, answers: template, source: "template", notes: [`${reason} Showing template answers.`] };
  }
}

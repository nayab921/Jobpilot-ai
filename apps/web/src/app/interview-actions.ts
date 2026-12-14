"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isDemoMode } from "@/lib/config";
import { getJob, getMasterCv, getMockSession, getMockSessions, takeAiQuota } from "@/lib/data";
import { demoMocks } from "@/lib/demo";
import { AiError, aiConfigured, groqChat } from "@/lib/groq";
import {
  parseReview,
  pickMockQuestions,
  prepSheet,
  reviewPrompt,
  scoreAnswer,
  summarizeMock,
  type Feedback,
  type MockItem,
  type MockSession,
} from "@/lib/interview";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const MAX_ANSWER = 3000;

async function saveSession(id: string, patch: Partial<Pick<MockSession, "items" | "overall" | "review" | "finished_at">>) {
  if (isDemoMode()) {
    const current = demoMocks.get(id);
    if (current) demoMocks.set(id, { ...current, ...patch });
    return true;
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("mock_interviews").update(patch).eq("id", id);
  return !error;
}

/** Starts a six-question practice session for a job, or general practice with "general". */
export async function startMock(target: string): Promise<{ error: string } | never> {
  const jobId = typeof target === "string" && target !== "general" ? target.slice(0, 64) : null;
  const [cv, job, past] = await Promise.all([getMasterCv(), jobId ? getJob(jobId) : null, getMockSessions()]);
  if (!cv) return { error: "Add your master CV first: the questions come from it." };
  if (jobId && !job) return { error: "This job is no longer available." };

  const sheet = prepSheet(cv, job);
  const round = past.filter((s) => s.job_id === (job?.id ?? null)).length;
  const items: MockItem[] = pickMockQuestions(sheet, round).map((question) => ({ question, answer: "", seconds: null, feedback: null }));
  const row = { job_id: job?.id ?? null, role_title: sheet.role.slice(0, 200), company: job?.company.slice(0, 200) ?? null, items };

  let id: string;
  if (isDemoMode()) {
    id = crypto.randomUUID();
    demoMocks.set(id, { id, ...row, overall: null, review: null, started_at: new Date().toISOString(), finished_at: null });
  } else {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.from("mock_interviews").insert(row).select("id").single();
    if (error || !data) {
      return { error: error?.message.includes("history is full") ? error.message : "Couldn't start the practice. Try again." };
    }
    id = data.id as string;
  }
  revalidatePath("/interview");
  redirect(`/interview/session/${id}`);
}

export type AnswerResult = { ok: true; feedback: Feedback } | { ok: false; error: string };

/** Saves one answer and returns instant rule-based feedback. */
export async function answerQuestion(sessionId: string, index: number, answer: string, seconds: number | null): Promise<AnswerResult> {
  const session = await getMockSession(String(sessionId));
  if (!session) return { ok: false, error: "This practice session wasn't found." };
  if (session.finished_at) return { ok: false, error: "This practice session is already finished." };
  if (!Number.isInteger(index) || index < 0 || index >= session.items.length) return { ok: false, error: "That question isn't valid." };
  if (typeof answer !== "string") return { ok: false, error: "That answer isn't valid." };

  const text = answer.replace(/\r\n/g, "\n").trim().slice(0, MAX_ANSWER);
  const [cv, job] = await Promise.all([getMasterCv(), session.job_id ? getJob(session.job_id) : null]);
  if (!cv) return { ok: false, error: "Add your master CV first." };

  const feedback = scoreAnswer(session.items[index].question, text, cv, job?.skills ?? []);
  const time = typeof seconds === "number" && Number.isFinite(seconds) ? Math.max(0, Math.min(3600, Math.round(seconds))) : null;
  const items = session.items.map((item, i) => (i === index ? { ...item, answer: text, seconds: time, feedback } : item));
  if (!(await saveSession(session.id, { items }))) return { ok: false, error: "Couldn't save your answer. Check your connection." };
  return { ok: true, feedback };
}

/** Finishes the session: one AI review for all answers when available, otherwise the rule-based feedback stands. */
export async function finishMock(sessionId: string): Promise<{ ok: false; error: string } | never> {
  const session = await getMockSession(String(sessionId));
  if (!session) return { ok: false, error: "This practice session wasn't found." };

  if (!session.finished_at) {
    let items = session.items;
    let review: string | null = null;
    const answered = items.some((i) => i.answer.trim());
    if (answered && aiConfigured()) {
      if (await takeAiQuota()) {
        try {
          const raw = await groqChat({ ...reviewPrompt(items, { title: session.role_title, company: session.company ?? "" }), json: true, maxTokens: 1800 });
          const parsed = parseReview(raw, items);
          if (parsed) {
            items = items.map((item, i) => (parsed.feedback[i] ? { ...item, feedback: parsed.feedback[i] } : item));
            review = parsed.summary || null;
          } else {
            review = "The AI review came back incomplete, so these scores are from JobPilot's own checks.";
          }
        } catch (err) {
          review = `${err instanceof AiError ? err.message : "The AI review failed."} These scores are from JobPilot's own checks.`;
        }
      } else {
        review = "You've used today's AI requests, so these scores are from JobPilot's own checks.";
      }
    }
    const overall = summarizeMock(items).overall;
    if (!(await saveSession(session.id, { items, review, overall, finished_at: new Date().toISOString() }))) {
      return { ok: false, error: "Couldn't save the results. Try again." };
    }
    revalidatePath("/interview");
  }
  redirect(`/interview/session/${session.id}`);
}

export async function deleteMock(sessionId: string): Promise<void> {
  const id = String(sessionId);
  if (isDemoMode()) demoMocks.delete(id);
  else {
    const supabase = await createSupabaseServerClient();
    await supabase.from("mock_interviews").delete().eq("id", id);
  }
  revalidatePath("/interview");
  redirect("/interview");
}

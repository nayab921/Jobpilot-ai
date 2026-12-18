"use server";

import { savePack, writeAnswers } from "@/app/application-actions";
import { generateCoverLetter } from "@/app/cv-actions";
import { pickCandidates } from "@/lib/autopilot";
import { getJobs, getMasterCv } from "@/lib/data";
import { DEFAULT_FILTERS } from "@/lib/filters";
import { hasProfile } from "@/lib/match";

export type Candidate = { id: string; title: string; company: string; score: number };
export type CandidatesResult = { ok: true; jobs: Candidate[] } | { ok: false; error: string };

/** The best new matches that haven't been saved, hidden or applied to yet. */
export async function autopilotCandidates(): Promise<CandidatesResult> {
  const master = await getMasterCv();
  if (!master) return { ok: false, error: "Upload your CV on the Master CV page first. Autopilot builds every application from it." };
  const result = await getJobs({ ...DEFAULT_FILTERS, sort: "match" });
  if (!hasProfile(result.profile)) return { ok: false, error: "Add your skills on the Profile page (or upload your CV) so Autopilot knows which jobs fit." };
  const jobs = pickCandidates(result.jobs).map((j) => ({ id: j.id, title: j.title, company: j.company, score: j.match?.score ?? 0 }));
  return { ok: true, jobs };
}

export type PrepareResult = { ok: true; source: "ai" | "template" } | { ok: false; error: string };

/** Prepares one application: cover letter and answers (fact-checked), saved to the tracker as "saved". */
export async function prepareApplication(jobId: string): Promise<PrepareResult> {
  if (typeof jobId !== "string" || !/^[0-9a-f-]{1,64}$/i.test(jobId)) return { ok: false, error: "That job ID isn't valid." };
  const [letter, answers] = await Promise.all([generateCoverLetter(jobId), writeAnswers(jobId)]);
  if (!letter.ok || !letter.letter) return { ok: false, error: letter.notes[0] ?? "Couldn't write the cover letter." };
  const saved = await savePack(jobId, { coverLetter: letter.letter, answers: answers.ok ? answers.answers : {} });
  if (!saved.ok) return saved;
  return { ok: true, source: letter.source === "ai" && answers.source === "ai" ? "ai" : "template" };
}


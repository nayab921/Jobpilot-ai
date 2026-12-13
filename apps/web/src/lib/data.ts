import "server-only";

import { io } from "next/cache";

import { isDemoMode } from "./config";
import { demoAiUse, demoJobs, demoMasterCv, demoProfile, demoStatus, usingSnapshot } from "./demo";
import { parseMasterCv, type MasterCv } from "./cv-schema";
import { matchesFilters } from "./filters";
import { EMPTY_PROFILE, hasProfile, scoreJob, type Match, type Profile } from "./match";
import { createSupabaseServerClient } from "./supabase/server";
import type { Filters, IngestRun, Job, JobStatus } from "./types";

// Columns for the list (descriptions are only loaded for the job that is open).
const LIST_COLUMNS =
  "id,source,source_id,title,company,company_logo,url,apply_url,location_text,eligibility,fields,skills," +
  "seniority,employment_type,salary_min,salary_max,salary_currency,salary_period,posted_at,expires_at";

const MAX_RESULTS = 300;

export type ScoredJob = Job & { match?: Match };

export type JobsResult = {
  jobs: ScoredJob[];
  profile: Profile | null;
  counts: { new: number; saved: number; hidden: number };
  lastRun: IngestRun | null;
  demo: boolean;
  demoSource: "snapshot" | "sample" | null;
  error: string | null;
};

/** PostgREST `or` filters are a mini-language; keep only characters that are safe inside it. */
function safeSearchTerm(q: string): string {
  return q.replace(/[^\p{L}\p{N} .+#-]/gu, " ").trim().slice(0, 60);
}

function applyView(jobs: Job[], statuses: Map<string, JobStatus>, filters: Filters) {
  const withStatus = jobs.map((job) => ({ ...job, status: statuses.get(job.id) ?? null }));
  const counts = {
    new: withStatus.filter((j) => j.status !== "hidden" && matchesFilters(j, filters)).length,
    saved: [...statuses.values()].filter((s) => s === "saved").length,
    hidden: [...statuses.values()].filter((s) => s === "hidden").length,
  };
  let list: Job[];
  if (filters.view === "saved") list = withStatus.filter((j) => j.status === "saved");
  else if (filters.view === "hidden") list = withStatus.filter((j) => j.status === "hidden");
  else list = withStatus.filter((j) => j.status !== "hidden" && matchesFilters(j, filters));
  return { list, counts };
}

/** Adds a match score to each job when the user has a profile, and sorts by it if asked. */
function withScores(jobs: Job[], profile: Profile | null, filters: Filters): ScoredJob[] {
  if (!hasProfile(profile)) return jobs;
  const now = new Date();
  const scored = jobs.map((job) => ({ ...job, match: scoreJob(job, profile, now) }));
  if (filters.sort === "match") scored.sort((a, b) => b.match.score - a.match.score);
  return scored;
}

export async function getProfile(): Promise<Profile | null> {
  await io(); // per-user data: always read at request time, never cached into a page
  if (isDemoMode()) return demoProfile.value;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("profiles")
    .select("full_name,headline,skills,fields,levels,cv_text")
    .maybeSingle();
  return data ? ({ ...EMPTY_PROFILE, ...data } as Profile) : null;
}

export async function getJobs(filters: Filters): Promise<JobsResult> {
  await io(); // results depend on the current time ("posted in the last N days"), so never prerender them
  if (isDemoMode()) {
    const { list, counts } = applyView(demoJobs(), demoStatus, filters);
    const profile = demoProfile.value;
    return {
      jobs: withScores(list, profile, filters).slice(0, MAX_RESULTS),
      profile,
      counts,
      lastRun: null,
      demo: true,
      demoSource: usingSnapshot() ? "snapshot" : "sample",
      error: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: statusRows, error: statusError } = await supabase.from("job_status").select("job_id,status");
  const statuses = new Map<string, JobStatus>((statusRows ?? []).map((r) => [r.job_id, r.status as JobStatus]));

  let jobs: Job[] = [];
  let error = statusError?.message ?? null;

  if (filters.view === "new") {
    const since = new Date(Date.now() - filters.maxAgeDays * 86_400_000).toISOString();
    let query = supabase
      .from("jobs")
      .select(LIST_COLUMNS)
      .eq("is_active", true)
      .in("seniority", filters.levels)
      .in("eligibility", filters.eligibility)
      .gte("posted_at", since)
      .order("posted_at", { ascending: false })
      .limit(MAX_RESULTS + statuses.size);
    if (filters.fields.length) query = query.overlaps("fields", filters.fields);
    const term = safeSearchTerm(filters.query);
    if (term) query = query.or(`title.ilike.*${term}*,company.ilike.*${term}*`);
    const { data, error: jobsError } = await query;
    jobs = (data ?? []) as unknown as Job[];
    error = jobsError?.message ?? error;
  } else {
    const ids = [...statuses].filter(([, s]) => s === filters.view).map(([id]) => id);
    if (ids.length) {
      const { data, error: jobsError } = await supabase
        .from("jobs")
        .select(LIST_COLUMNS)
        .in("id", ids)
        .order("posted_at", { ascending: false });
      jobs = (data ?? []) as unknown as Job[];
      error = jobsError?.message ?? error;
    }
  }

  // The database already filtered "new" jobs; run the same rules again so counts and lists always agree.
  const { list, counts } = applyView(jobs, statuses, { ...filters, query: "" });
  const { data: runRows } = await supabase
    .from("ingest_runs")
    .select("finished_at,kept,source_counts,errors")
    .order("id", { ascending: false })
    .limit(1);

  const profile = await getProfile();
  return {
    jobs: withScores(list, profile, filters).slice(0, MAX_RESULTS),
    profile,
    counts,
    lastRun: (runRows?.[0] as IngestRun | undefined) ?? null,
    demo: false,
    demoSource: null,
    error,
  };
}

export async function getJob(id: string): Promise<ScoredJob | null> {
  await io();
  const job = await loadJob(id);
  if (!job) return null;
  const profile = await getProfile();
  return hasProfile(profile) ? { ...job, match: scoreJob(job, profile) } : job;
}

async function loadJob(id: string): Promise<Job | null> {
  if (isDemoMode()) {
    const job = demoJobs().find((j) => j.id === id);
    return job ? { ...job, status: demoStatus.get(id) ?? null } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("jobs").select(`${LIST_COLUMNS},description`).eq("id", id).maybeSingle();
  if (!data) return null;
  const { data: status } = await supabase.from("job_status").select("status").eq("job_id", id).maybeSingle();
  return { ...(data as unknown as Job), status: (status?.status as JobStatus | undefined) ?? null };
}

export async function getCurrentEmail(): Promise<string | null> {
  if (isDemoMode()) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  return (data?.claims?.email as string | undefined) ?? null;
}

/** The signed-in user's master CV, or null if they haven't made one yet. */
export async function getMasterCv(): Promise<MasterCv | null> {
  await io();
  if (isDemoMode()) return demoMasterCv.value;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("profiles").select("master_cv").maybeSingle();
  if (!data?.master_cv) return null;
  const parsed = parseMasterCv(data.master_cv);
  return parsed.ok ? parsed.cv : null;
}

export const AI_DAILY_LIMIT = Math.min(Math.max(Number(process.env.AI_DAILY_LIMIT) || 20, 1), 30);

/** Counts one AI request for the current user. False once today's limit is used up. */
export async function takeAiQuota(): Promise<boolean> {
  if (isDemoMode()) {
    const today = new Date().toISOString().slice(0, 10);
    if (demoAiUse.day !== today) Object.assign(demoAiUse, { day: today, count: 0 });
    demoAiUse.count += 1;
    return demoAiUse.count <= AI_DAILY_LIMIT;
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("use_ai_quota", { daily_limit: AI_DAILY_LIMIT });
  return !error && data === true;
}

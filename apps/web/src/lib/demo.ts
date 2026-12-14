import "server-only";

import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import sample from "./demo-sample.json";
import type { MasterCv } from "./cv-schema";
import { EMPTY_PROFILE, type Profile } from "./match";
import type { MockSession } from "./interview";
import type { AppEvent, Application } from "./tracker";
import type { Job, JobStatus } from "./types";

type StoredJob = Omit<Job, "id" | "status">;

/** Where the worker's local snapshot lives (git-ignored). Falls back to a small fictional sample. */
function snapshotPath(): string {
  return process.env.DEMO_DATA_FILE || path.join(/*turbopackIgnore: true*/ process.cwd(), "..", "..", "data", "jobs.snapshot.json");
}

let cache: { mtime: number; jobs: Job[] } | null = null;

function toId(job: StoredJob): string {
  return createHash("sha1").update(`${job.source}:${job.source_id}`).digest("hex").slice(0, 16);
}

export function demoJobs(): Job[] {
  const file = snapshotPath();
  if (existsSync(/*turbopackIgnore: true*/ file)) {
    const mtime = statSync(/*turbopackIgnore: true*/ file).mtimeMs;
    if (!cache || cache.mtime !== mtime) {
      const rows = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as StoredJob[];
      cache = { mtime, jobs: rows.map((row) => ({ ...row, id: toId(row) })) };
    }
    return cache.jobs;
  }
  // The fictional sample stores ages instead of dates so it always looks current.
  const now = Date.now();
  return (sample as (Omit<StoredJob, "posted_at"> & { posted_hours_ago: number })[]).map(({ posted_hours_ago, ...row }) => {
    const job = { ...row, posted_at: new Date(now - posted_hours_ago * 3_600_000).toISOString() } as StoredJob;
    return { ...job, id: toId(job) };
  });
}

export function usingSnapshot(): boolean {
  return existsSync(/*turbopackIgnore: true*/ snapshotPath());
}

// Saved / hidden state in demo mode lives in memory for the life of the dev server.
const globalForDemo = globalThis as unknown as { __jobpilotStatus?: Map<string, JobStatus> };
export const demoStatus: Map<string, JobStatus> = (globalForDemo.__jobpilotStatus ??= new Map());

// The demo profile also lives in memory, so the match score can be tried without an account.
const globalForProfile = globalThis as unknown as { __jobpilotProfile?: { value: Profile } };
export const demoProfile: { value: Profile } = (globalForProfile.__jobpilotProfile ??= { value: { ...EMPTY_PROFILE } });

// Demo master CV and AI usage counter, kept in memory like the rest of demo mode.
const globalForCv = globalThis as unknown as {
  __jobpilotMasterCv?: { value: MasterCv | null };
  __jobpilotAiUse?: { day: string; count: number };
};
export const demoMasterCv: { value: MasterCv | null } = (globalForCv.__jobpilotMasterCv ??= { value: null });
export const demoAiUse: { day: string; count: number } = (globalForCv.__jobpilotAiUse ??= { day: "", count: 0 });

// Demo applications: the extra tracker details and the stage history, both in memory.
export type DemoApp = Omit<Application, "job" | "status">;
const globalForApps = globalThis as unknown as { __jobpilotApps?: Map<string, DemoApp>; __jobpilotEvents?: AppEvent[] };
export const demoApps: Map<string, DemoApp> = (globalForApps.__jobpilotApps ??= new Map());
export const demoEvents: AppEvent[] = (globalForApps.__jobpilotEvents ??= []);

/** Sets a demo status and records the change in the history, like the database trigger does. */
export function demoSetStatus(jobId: string, status: JobStatus | null): void {
  const from = demoStatus.get(jobId) ?? null;
  if (status) demoStatus.set(jobId, status);
  else demoStatus.delete(jobId);
  if (status && status !== from) demoEvents.push({ job_id: jobId, from_status: from, to_status: status, at: new Date().toISOString() });
}

// Demo mock interviews, in memory.
const globalForMocks = globalThis as unknown as { __jobpilotMocks?: Map<string, MockSession> };
export const demoMocks: Map<string, MockSession> = (globalForMocks.__jobpilotMocks ??= new Map());

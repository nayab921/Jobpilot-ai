import type { Field, Job } from "./types";

/** Application tracker: stages, what each move changes, follow-ups and the weekly summary. Pure and tested. */

export const STAGES = ["saved", "applied", "interview", "offer", "rejected"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  saved: "Saved",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

export const FOLLOW_UP_AFTER_DAYS = 7;

export type Answers = Record<string, string>;

export type Application = {
  job: Pick<Job, "id" | "title" | "company" | "company_logo" | "url" | "source" | "fields" | "eligibility" | "posted_at">;
  status: Stage;
  applied_at: string | null;
  interview_at: string | null;
  follow_up_on: string | null; // YYYY-MM-DD
  note: string | null;
  cover_letter: string | null;
  answers: Answers;
  updated_at: string;
};

export type AppEvent = { job_id: string; from_status: string | null; to_status: string; at: string };

/** Today's date in Pakistan as YYYY-MM-DD. */
export function todayPk(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGES as readonly string[]).includes(value);
}

export type StagePatch = Partial<Pick<Application, "status" | "applied_at" | "follow_up_on">>;

/** What changes when an application moves to a stage. */
export function stagePatch(current: Pick<Application, "applied_at" | "follow_up_on"> | null, to: Stage, now: Date = new Date()): StagePatch {
  const patch: StagePatch = { status: to };
  if (to === "applied") {
    patch.applied_at = current?.applied_at ?? now.toISOString();
    patch.follow_up_on = current?.follow_up_on ?? addDays(todayPk(now), FOLLOW_UP_AFTER_DAYS);
  } else if (to === "interview" || to === "offer" || to === "rejected") {
    // They replied, so there's nothing to chase any more.
    patch.follow_up_on = null;
    if (!current?.applied_at) patch.applied_at = now.toISOString();
  }
  return patch;
}

export function followUpDue(app: Pick<Application, "status" | "follow_up_on">, today: string): boolean {
  return app.status === "applied" && Boolean(app.follow_up_on) && (app.follow_up_on as string) <= today;
}

export function daysSince(iso: string | null, now: Date = new Date()): number | null {
  if (!iso) return null;
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}

/** A short, polite follow-up e-mail. */
export function followUpEmail(app: Pick<Application, "job" | "applied_at">, name: string): { subject: string; body: string } {
  const when = app.applied_at
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Karachi" }).format(new Date(app.applied_at))
    : "recently";
  return {
    subject: `Following up: ${app.job.title} application`,
    body: [
      "Hello,",
      `I applied for the ${app.job.title} role at ${app.job.company} on ${when} and wanted to check whether there is any update on my application.`,
      `I'm still very interested in the role and happy to share anything else that would help, such as code samples or a short call at a time that suits your team.`,
      "Thank you for your time.",
      `Kind regards,\n${name || "Your name"}`,
    ].join("\n\n"),
  };
}

export type WeeklySummary = {
  appliedThisWeek: number;
  repliesThisWeek: number;
  interviewsThisWeek: number;
  totalApplied: number;
  totalReplies: number;
  responseRate: number | null; // 0..100, null until something has been applied to
  fieldStats: { field: Field; applied: number; replies: number }[];
};

const REPLY: Stage[] = ["interview", "offer", "rejected"];

export function weeklySummary(apps: Application[], events: AppEvent[], now: Date = new Date()): WeeklySummary {
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const recent = events.filter((e) => new Date(e.at).getTime() >= weekAgo);
  const applied = apps.filter((a) => a.status !== "saved");
  const replied = applied.filter((a) => REPLY.includes(a.status));

  const byField = new Map<Field, { applied: number; replies: number }>();
  for (const app of applied) {
    for (const field of app.job.fields) {
      const stat = byField.get(field) ?? { applied: 0, replies: 0 };
      stat.applied += 1;
      if (REPLY.includes(app.status)) stat.replies += 1;
      byField.set(field, stat);
    }
  }

  return {
    appliedThisWeek: new Set(recent.filter((e) => e.to_status === "applied").map((e) => e.job_id)).size,
    repliesThisWeek: new Set(recent.filter((e) => REPLY.includes(e.to_status as Stage)).map((e) => e.job_id)).size,
    interviewsThisWeek: new Set(recent.filter((e) => e.to_status === "interview").map((e) => e.job_id)).size,
    totalApplied: applied.length,
    totalReplies: replied.length,
    responseRate: applied.length ? Math.round((replied.length / applied.length) * 100) : null,
    fieldStats: [...byField.entries()]
      .map(([field, s]) => ({ field, ...s }))
      .sort((a, b) => b.replies / b.applied - a.replies / a.applied || b.applied - a.applied),
  };
}

/** An ISO time as a Pakistan-time value for <input type="datetime-local"> (YYYY-MM-DDTHH:mm). */
export function toPkInput(iso: string | null): string {
  if (!iso) return "";
  const pk = new Date(new Date(iso).getTime() + 5 * 3_600_000); // Pakistan has no daylight saving: always UTC+5
  return pk.toISOString().slice(0, 16);
}

export function formatPk(iso: string, withTime = true): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(withTime ? { hour: "numeric", minute: "2-digit", hour12: true } : {}),
    timeZone: "Asia/Karachi",
  }).format(new Date(iso));
}

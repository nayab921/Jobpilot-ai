/**
 * Autopilot: JobPilot picks the best new matches and prepares each application (tailored CV, cover letter,
 * form answers) on its own. The user's only job is to approve. Nothing is ever submitted to a job site
 * by a bot: approving opens the posting with everything ready to paste, and marks it applied.
 */

export const AUTOPILOT = {
  /** Jobs prepared per run. Each one uses 2 AI requests, so this stays well under the daily limit. */
  perRun: 5,
  /** Only jobs at least this good a match are prepared. */
  minScore: 55,
  /** The queue isn't refilled automatically while this many are already waiting. */
  enoughWaiting: 3,
} as const;

type Candidate = { id: string; status?: string | null; match?: { score: number } };

/** The untouched jobs worth preparing, best match first. */
export function pickCandidates<T extends Candidate>(jobs: T[], limit: number = AUTOPILOT.perRun, minScore: number = AUTOPILOT.minScore): T[] {
  return jobs
    .filter((j) => !j.status && j.match && j.match.score >= minScore)
    .sort((a, b) => (b.match?.score ?? 0) - (a.match?.score ?? 0))
    .slice(0, limit);
}

/** A tracked job is waiting for approval when its pack is ready and it hasn't been applied to yet. */
export function isAwaitingApproval(app: { status: string | null; cover_letter: string | null }): boolean {
  return app.status === "saved" && Boolean(app.cover_letter?.trim());
}

import type { Eligibility, Field, Job, Level } from "./types";

/**
 * Explainable match score (0–100) between a job and the user's profile.
 * Every point comes from a named part, so the UI can show exactly why a job scored what it did.
 *
 *   Skills    50  share of the job's skills you have
 *   Field     20  the job is in one of your fields
 *   Level     15  the job's level is one you chose
 *   Location  10  how clearly you can apply from Pakistan
 *   Freshness  5  newer postings get more replies
 */

export type Profile = {
  full_name: string | null;
  headline: string | null;
  skills: string[];
  fields: Field[];
  levels: Level[];
  cv_text: string | null;
};

export const EMPTY_PROFILE: Profile = {
  full_name: null,
  headline: null,
  skills: [],
  fields: [],
  levels: ["intern", "entry", "junior", "mid", "unspecified"],
  cv_text: null,
};

export type MatchPart = { key: "skills" | "field" | "level" | "location" | "freshness"; label: string; points: number; max: number; note: string };

export type Match = {
  score: number;
  label: "Strong match" | "Good match" | "Fair match" | "Low match";
  matched: string[];
  missing: string[];
  parts: MatchPart[];
};

const LEVEL_ORDER: Level[] = ["intern", "entry", "junior", "mid", "senior", "lead"];
// Skills counted toward the score: long lists in big postings shouldn't punish a good fit (max 8), and a
// posting that names only one or two skills tells us too little to award full marks (min 4).
const MAX_COUNTED_SKILLS = 8;
const MIN_COUNTED_SKILLS = 4;

const LOCATION_POINTS: Record<Eligibility, [number, string]> = {
  worldwide: [10, "Open worldwide"],
  pakistan: [10, "Pakistan is listed"],
  asia: [8, "Open to Asia"],
  pakistan_only: [6, "Pakistan only (may be a local company)"],
  maybe: [4, "Location unclear, check the posting"],
};

export function hasProfile(profile: Profile | null | undefined): profile is Profile {
  return Boolean(profile && (profile.skills.length || profile.fields.length));
}

export function scoreJob(
  job: Pick<Job, "skills" | "fields" | "seniority" | "eligibility" | "posted_at">,
  profile: Profile,
  now: Date = new Date(),
): Match {
  const mine = new Set(profile.skills.map((s) => s.toLowerCase()));
  const matched = job.skills.filter((s) => mine.has(s.toLowerCase()));
  const missing = job.skills.filter((s) => !mine.has(s.toLowerCase()));

  // Skills (50)
  let skillPoints: number;
  let skillNote: string;
  if (!job.skills.length) {
    skillPoints = 25;
    skillNote = "The posting names no specific skills";
  } else {
    const counted = Math.min(Math.max(job.skills.length, MIN_COUNTED_SKILLS), MAX_COUNTED_SKILLS);
    skillPoints = Math.round((Math.min(matched.length, counted) / counted) * 50);
    skillNote = `You have ${matched.length} of ${job.skills.length} skills it mentions`;
  }

  // Field (20)
  const jobFields = job.fields.filter((f) => f !== "general");
  let fieldPoints: number;
  let fieldNote: string;
  if (!profile.fields.length) {
    fieldPoints = 10;
    fieldNote = "Choose your fields in your profile";
  } else if (jobFields.some((f) => profile.fields.includes(f))) {
    fieldPoints = 20;
    fieldNote = "In one of your fields";
  } else if (!jobFields.length) {
    fieldPoints = 12;
    fieldNote = "General software role";
  } else {
    fieldPoints = 0;
    fieldNote = "Outside your chosen fields";
  }

  // Level (15)
  let levelPoints: number;
  let levelNote: string;
  if (profile.levels.includes(job.seniority)) {
    levelPoints = 15;
    levelNote = "A level you're looking for";
  } else if (job.seniority === "unspecified") {
    levelPoints = 10;
    levelNote = "Level not stated";
  } else {
    const highest = Math.max(-1, ...profile.levels.map((l) => LEVEL_ORDER.indexOf(l)));
    const gap = LEVEL_ORDER.indexOf(job.seniority) - highest;
    levelPoints = gap === 1 ? 6 : 0;
    levelNote = gap > 0 ? (gap === 1 ? "One level above what you chose" : "Well above your level") : "Below the levels you chose";
  }

  // Location (10)
  const [locationPoints, locationNote] = LOCATION_POINTS[job.eligibility];

  // Freshness (5)
  const days = (now.getTime() - new Date(job.posted_at).getTime()) / 86_400_000;
  const freshPoints = days < 2 ? 5 : days < 7 ? 3 : 1;
  const freshNote = days < 2 ? "Posted in the last 2 days" : days < 7 ? "Posted this week" : "Older than a week";

  const parts: MatchPart[] = [
    { key: "skills", label: "Skills", points: skillPoints, max: 50, note: skillNote },
    { key: "field", label: "Field", points: fieldPoints, max: 20, note: fieldNote },
    { key: "level", label: "Level", points: levelPoints, max: 15, note: levelNote },
    { key: "location", label: "Location", points: locationPoints, max: 10, note: locationNote },
    { key: "freshness", label: "Freshness", points: freshPoints, max: 5, note: freshNote },
  ];
  const score = Math.max(0, Math.min(100, parts.reduce((sum, p) => sum + p.points, 0)));
  const label = score >= 75 ? "Strong match" : score >= 55 ? "Good match" : score >= 35 ? "Fair match" : "Low match";
  return { score, label, matched, missing, parts };
}

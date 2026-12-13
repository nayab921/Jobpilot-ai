import type { Field, Level } from "./types";

/**
 * Ready-made search links for LinkedIn and Google Jobs. JobPilot never scrapes or automates LinkedIn:
 * these links just open LinkedIn's own search with the right filters, and you browse it yourself.
 */

export const FIELD_KEYWORDS: Record<Field, string> = {
  frontend: "frontend developer",
  backend: "backend developer",
  fullstack: "full stack developer",
  mobile: "mobile developer",
  ai_ml: "AI engineer",
  data: "data engineer",
  qa: "QA engineer",
  devops: "DevOps engineer",
  security: "security engineer",
  design: "UI UX designer",
  general: "software engineer",
};

/** LinkedIn experience-level codes used in its job-search URL (f_E). */
const LINKEDIN_LEVEL: Partial<Record<Level, string>> = {
  intern: "1",
  entry: "2",
  junior: "2",
  mid: "3",
  senior: "4",
};

/** LinkedIn "posted within" options (f_TPR), in seconds. */
export const POSTED_WITHIN = {
  day: "r86400",
  week: "r604800",
  month: "r2592000",
} as const;
export type PostedWithin = keyof typeof POSTED_WITHIN;

// geoId 92000000 is LinkedIn's "Worldwide" location.
const WORLDWIDE_GEO_ID = "92000000";

export function linkedInSearchUrl(options: {
  keywords: string;
  levels?: Level[];
  postedWithin?: PostedWithin;
}): string {
  const sp = new URLSearchParams();
  sp.set("keywords", options.keywords.trim());
  sp.set("geoId", WORLDWIDE_GEO_ID);
  sp.set("f_WT", "2"); // remote
  sp.set("f_TPR", POSTED_WITHIN[options.postedWithin ?? "week"]);
  const levels = [...new Set((options.levels ?? []).map((l) => LINKEDIN_LEVEL[l]).filter(Boolean))].sort();
  if (levels.length) sp.set("f_E", levels.join(","));
  sp.set("sortBy", "DD"); // newest first
  return `https://www.linkedin.com/jobs/search/?${sp.toString()}`;
}

export function googleJobsUrl(keywords: string): string {
  const sp = new URLSearchParams({ q: `${keywords.trim()} remote jobs`, ibp: "htl;jobs" });
  return `https://www.google.com/search?${sp.toString()}`;
}

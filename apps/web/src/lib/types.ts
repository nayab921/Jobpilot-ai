export const FIELDS = [
  "frontend",
  "backend",
  "fullstack",
  "mobile",
  "ai_ml",
  "data",
  "qa",
  "devops",
  "security",
  "design",
  "general",
] as const;
export type Field = (typeof FIELDS)[number];

export const LEVELS = ["intern", "entry", "junior", "mid", "unspecified", "senior", "lead"] as const;
export type Level = (typeof LEVELS)[number];

export const ELIGIBILITY = ["worldwide", "pakistan", "asia", "maybe", "pakistan_only"] as const;
export type Eligibility = (typeof ELIGIBILITY)[number];

export const STATUSES = ["saved", "hidden", "applied", "interview", "offer", "rejected"] as const;
export type JobStatus = (typeof STATUSES)[number];

export const VIEWS = ["new", "saved", "hidden"] as const;
export type View = (typeof VIEWS)[number];

export type Job = {
  id: string;
  source: string;
  source_id: string;
  title: string;
  company: string;
  company_logo: string | null;
  url: string;
  apply_url: string | null;
  location_text: string | null;
  eligibility: Eligibility;
  fields: Field[];
  skills: string[];
  seniority: Level;
  employment_type: string | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: string | null;
  description: string | null;
  posted_at: string;
  expires_at: string | null;
  first_seen_at?: string;
  status?: JobStatus | null;
};

export const SORTS = ["newest", "match"] as const;
export type Sort = (typeof SORTS)[number];

export type Filters = {
  view: View;
  sort: Sort;
  fields: Field[];
  levels: Level[];
  eligibility: Eligibility[];
  maxAgeDays: number;
  query: string;
};

export type IngestRun = {
  finished_at: string | null;
  kept: number;
  source_counts: Record<string, { fetched: number; kept: number }>;
  errors: { source: string; error: string }[];
};

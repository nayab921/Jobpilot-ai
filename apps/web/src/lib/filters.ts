import {
  ELIGIBILITY,
  FIELDS,
  LEVELS,
  SORTS,
  VIEWS,
  type Eligibility,
  type Field,
  type Filters,
  type Level,
  type Sort,
  type View,
} from "./types";

export const AGE_OPTIONS = [1, 3, 7, 14, 21] as const;

export const DEFAULT_FILTERS: Filters = {
  view: "new",
  sort: "newest",
  fields: [],
  levels: ["intern", "entry", "junior", "mid", "unspecified"],
  eligibility: ["worldwide", "pakistan", "asia", "maybe"],
  maxAgeDays: 14,
  query: "",
};

type RawParams = Record<string, string | string[] | undefined>;

function list<T extends string>(value: string | string[] | undefined, allowed: readonly T[]): T[] {
  const parts = (Array.isArray(value) ? value : value ? [value] : []).flatMap((v) => v.split(","));
  return [...new Set(parts.filter((p): p is T => (allowed as readonly string[]).includes(p)))];
}

/** Read filters from the URL. Unknown values are ignored, so a hand-edited URL can't break the page. */
export function parseFilters(params: RawParams): Filters {
  const view = (VIEWS as readonly string[]).includes(String(params.view)) ? (params.view as View) : "new";
  const age = Number(params.age);
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const sort = (SORTS as readonly string[]).includes(String(params.sort)) ? (params.sort as Sort) : "newest";
  return {
    view,
    sort,
    fields: params.field === undefined ? DEFAULT_FILTERS.fields : list<Field>(params.field, FIELDS),
    levels: params.level === undefined ? DEFAULT_FILTERS.levels : list<Level>(params.level, LEVELS),
    eligibility:
      params.elig === undefined ? DEFAULT_FILTERS.eligibility : list<Eligibility>(params.elig, ELIGIBILITY),
    maxAgeDays: (AGE_OPTIONS as readonly number[]).includes(age) ? age : DEFAULT_FILTERS.maxAgeDays,
    query,
  };
}

/** Write filters back to a query string, leaving out values that equal the defaults. */
export function filtersToSearch(filters: Filters, extra: Record<string, string | undefined> = {}): string {
  const sp = new URLSearchParams();
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));
  if (filters.view !== DEFAULT_FILTERS.view) sp.set("view", filters.view);
  if (filters.sort !== DEFAULT_FILTERS.sort) sp.set("sort", filters.sort);
  if (!same(filters.fields, DEFAULT_FILTERS.fields)) sp.set("field", filters.fields.join(","));
  if (!same(filters.levels, DEFAULT_FILTERS.levels)) sp.set("level", filters.levels.join(","));
  if (!same(filters.eligibility, DEFAULT_FILTERS.eligibility)) sp.set("elig", filters.eligibility.join(","));
  if (filters.maxAgeDays !== DEFAULT_FILTERS.maxAgeDays) sp.set("age", String(filters.maxAgeDays));
  if (filters.query) sp.set("q", filters.query);
  for (const [key, value] of Object.entries(extra)) if (value) sp.set(key, value);
  const text = sp.toString();
  return text ? `?${text}` : "";
}

/** Shared matching logic (used by demo mode and by tests; the database applies the same rules). */
export function matchesFilters(
  job: {
    fields: string[];
    seniority: string;
    eligibility: string;
    posted_at: string;
    title: string;
    company: string;
    skills: string[];
  },
  filters: Filters,
  now: Date = new Date(),
): boolean {
  if (filters.fields.length && !job.fields.some((f) => (filters.fields as string[]).includes(f))) return false;
  if (!(filters.levels as string[]).includes(job.seniority)) return false;
  if (!(filters.eligibility as string[]).includes(job.eligibility)) return false;
  const ageMs = now.getTime() - new Date(job.posted_at).getTime();
  if (ageMs > filters.maxAgeDays * 86_400_000) return false;
  if (filters.query) {
    const q = filters.query.toLowerCase();
    const haystack = `${job.title} ${job.company} ${job.skills.join(" ")}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

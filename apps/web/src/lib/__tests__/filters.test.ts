import { describe, expect, it } from "vitest";

import { DEFAULT_FILTERS, filtersToSearch, matchesFilters, parseFilters } from "@/lib/filters";

const job = {
  fields: ["frontend"],
  seniority: "junior",
  eligibility: "worldwide",
  posted_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
  title: "Junior React Developer",
  company: "Acme",
  skills: ["React", "TypeScript"],
};

describe("parseFilters", () => {
  it("uses defaults for an empty URL", () => {
    expect(parseFilters({})).toEqual(DEFAULT_FILTERS);
  });

  it("ignores unknown or malicious values", () => {
    const f = parseFilters({ field: "frontend,<script>", level: "junior", age: "999", view: "admin", elig: "x" });
    expect(f.fields).toEqual(["frontend"]);
    expect(f.levels).toEqual(["junior"]);
    expect(f.maxAgeDays).toBe(DEFAULT_FILTERS.maxAgeDays);
    expect(f.view).toBe("new");
    expect(f.eligibility).toEqual([]);
  });

  it("round-trips through the query string", () => {
    const f = { ...DEFAULT_FILTERS, sort: "match" as const, fields: ["ai_ml" as const], maxAgeDays: 3, query: "python" };
    const params = Object.fromEntries(new URLSearchParams(filtersToSearch(f)));
    expect(parseFilters(params)).toEqual(f);
  });

  it("writes nothing for default filters", () => {
    expect(filtersToSearch(DEFAULT_FILTERS)).toBe("");
  });
});

describe("matchesFilters", () => {
  it("matches a junior worldwide frontend job", () => {
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, fields: ["frontend"] })).toBe(true);
  });
  it("respects field, level, eligibility, age and search", () => {
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, fields: ["backend"] })).toBe(false);
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, levels: ["senior"] })).toBe(false);
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, eligibility: ["asia"] })).toBe(false);
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, maxAgeDays: 1 })).toBe(false);
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, query: "typescript" })).toBe(true);
    expect(matchesFilters(job, { ...DEFAULT_FILTERS, query: "golang" })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";

import { EMPTY_PROFILE, hasProfile, scoreJob, type Profile } from "@/lib/match";
import { findSkills } from "@/lib/skills";

const now = new Date("2026-12-13T12:00:00Z");
const profile: Profile = {
  ...EMPTY_PROFILE,
  skills: ["React", "TypeScript", "Next.js", "Tailwind", "Python", "Git"],
  fields: ["frontend", "fullstack", "ai_ml"],
  levels: ["intern", "entry", "junior", "unspecified"],
};
const job = {
  skills: ["React", "TypeScript", "Tailwind", "GraphQL"],
  fields: ["frontend" as const],
  seniority: "junior" as const,
  eligibility: "worldwide" as const,
  posted_at: "2026-12-13T06:00:00Z",
};

describe("scoreJob", () => {
  it("gives a strong score to a close fit and lists matched and missing skills", () => {
    const m = scoreJob(job, profile, now);
    expect(m.matched).toEqual(["React", "TypeScript", "Tailwind"]);
    expect(m.missing).toEqual(["GraphQL"]);
    // 3/4 skills = 38, field 20, level 15, location 10, fresh 5
    expect(m.score).toBe(88);
    expect(m.label).toBe("Strong match");
    expect(m.parts.reduce((s, p) => s + p.max, 0)).toBe(100);
  });

  it("is case-insensitive for skills", () => {
    expect(scoreJob(job, { ...profile, skills: ["react", "typescript", "tailwind"] }, now).matched).toHaveLength(3);
  });

  it("penalises other fields, senior levels and unclear locations", () => {
    const senior = scoreJob({ ...job, seniority: "senior", fields: ["devops"], eligibility: "maybe" }, profile, now);
    expect(senior.score).toBeLessThan(55);
    expect(senior.parts.find((p) => p.key === "level")?.points).toBe(0);
    expect(senior.parts.find((p) => p.key === "field")?.points).toBe(0);
  });

  it("gives partial level credit one step up", () => {
    const mid = scoreJob({ ...job, seniority: "mid" }, profile, now);
    expect(mid.parts.find((p) => p.key === "level")?.points).toBe(6);
  });

  it("caps counted skills so long skill lists don't sink a good fit", () => {
    const many = { ...job, skills: [...profile.skills, "Go", "Rust", "Kotlin", "Swift", "PHP", "Ruby"] };
    expect(scoreJob(many, profile, now).parts[0].points).toBe(38); // 6 of max 8 counted
  });

  it("doesn't give full skill marks when a posting names only a couple of skills", () => {
    expect(scoreJob({ ...job, skills: ["React", "Python"] }, profile, now).parts[0].points).toBe(25);
  });

  it("handles postings with no skills and empty profiles", () => {
    expect(scoreJob({ ...job, skills: [] }, profile, now).parts[0].points).toBe(25);
    const empty = scoreJob(job, EMPTY_PROFILE, now);
    expect(empty.score).toBeGreaterThanOrEqual(0);
    expect(hasProfile(EMPTY_PROFILE)).toBe(false);
    expect(hasProfile(profile)).toBe(true);
  });

  it("always stays between 0 and 100", () => {
    for (const seniority of ["intern", "lead", "unspecified"] as const) {
      for (const eligibility of ["worldwide", "maybe", "pakistan_only"] as const) {
        const s = scoreJob({ ...job, seniority, eligibility, posted_at: "2020-01-01T00:00:00Z" }, profile, now).score;
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe("findSkills", () => {
  it("reads skills from CV text", () => {
    const cv = "Frontend developer. React, Next.js, Tailwind CSS, TypeScript. Python, FastAPI, Docker, GitHub Actions.";
    expect(findSkills(cv)).toEqual(
      expect.arrayContaining(["React", "Next.js", "Tailwind", "TypeScript", "Python", "FastAPI", "Docker", "CI/CD", "Git"]),
    );
  });
  it("doesn't invent skills from ordinary words", () => {
    const found = findSkills("I rest on weekends and enjoy spring walks with friends.");
    expect(found).not.toContain("REST APIs");
    expect(found).not.toContain("Spring");
  });
});

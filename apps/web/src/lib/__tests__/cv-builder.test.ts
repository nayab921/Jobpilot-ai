import { describe, expect, it } from "vitest";

import { AUTOPILOT, isAwaitingApproval, pickCandidates } from "@/lib/autopilot";
import { applyRoleCv, baseRoleCv, profileFromCv, tidyPdfText, withSuggestions } from "@/lib/cv-builder";
import { EMPTY_PROFILE } from "@/lib/match";

import { SAMPLE_CV } from "./fixtures";

describe("CV upload helpers", () => {
  it("tidies PDF text", () => {
    expect(tidyPdfText("A  \t b\r\n\n\n\nC ")).toBe("A b\n\nC");
  });
  it("fills an empty profile from the CV and keeps what the user typed", () => {
    const fresh = profileFromCv(SAMPLE_CV, null, "cv text");
    expect(fresh.full_name).toBe(SAMPLE_CV.contact.name);
    expect(fresh.skills!.length).toBeGreaterThan(0);
    expect(fresh.cv_text).toBe("cv text");
    const kept = profileFromCv(SAMPLE_CV, { ...EMPTY_PROFILE, full_name: "Typed Name", headline: "Mine", skills: ["Rust"] }, "t");
    expect(kept.full_name).toBe("Typed Name");
    expect(kept.headline).toBe("Mine");
    expect(kept.skills![0]).toBe("Rust");
  });
});

describe("CV for a role", () => {
  it("keeps contact, education and experience exactly", () => {
    const r = applyRoleCv(SAMPLE_CV, "Frontend Developer", "", { summary: "Frontend developer who builds React apps." });
    expect(r.cv.contact).toEqual(SAMPLE_CV.contact);
    expect(r.cv.education).toEqual(SAMPLE_CV.education);
    expect(r.cv.experience.map((e) => e.role)).toEqual(SAMPLE_CV.experience.map((e) => e.role));
  });
  it("rejects an AI summary that invents skills", () => {
    const r = applyRoleCv(SAMPLE_CV, "Backend Developer", "", { summary: "Expert in Kotlin and Kubernetes." });
    expect(r.cv.summary).not.toContain("Kotlin");
    expect(r.notes.join(" ")).toContain("Kotlin");
  });
  it("orders projects by the AI's list, ignoring names that don't exist", () => {
    const names = SAMPLE_CV.projects.map((p) => p.name);
    const wanted = [names[names.length - 1], "Made Up Project"];
    const r = applyRoleCv(SAMPLE_CV, "AI Engineer", "", { projectOrder: wanted });
    expect(r.cv.projects[0].name).toBe(names[names.length - 1]);
    expect(r.cv.projects.some((p) => p.name === "Made Up Project")).toBe(false);
  });
  it("returns new project ideas separately, never inside the CV", () => {
    const r = applyRoleCv(SAMPLE_CV, "AI Engineer", "", {
      suggestions: [
        { name: "RAG Chatbot", tech: ["Python"], bullets: ["Answers questions over PDFs"], why: "Shows LLM skills" },
        { name: "", tech: [], bullets: [] },
        { name: SAMPLE_CV.projects[0].name, tech: [], bullets: [] },
      ],
    });
    expect(r.suggestions.map((s) => s.name)).toEqual(["RAG Chatbot"]);
    expect(r.cv.projects.some((p) => p.name === "RAG Chatbot")).toBe(false);
    const withIdea = withSuggestions(r.cv, [r.suggestions[0]]);
    expect(withIdea.projects[0].name).toBe("RAG Chatbot");
    expect(withIdea.projects.length).toBeLessThanOrEqual(4);
  });
  it("works without AI and never leaves {company} in the summary", () => {
    const r = baseRoleCv({ ...SAMPLE_CV, summary: "I want to join {company}." }, "Frontend Developer");
    expect(r.cv.summary).not.toContain("{company}");
    expect(applyRoleCv(SAMPLE_CV, "X Role", "", "not json").cv.contact).toEqual(SAMPLE_CV.contact);
  });
});

describe("Autopilot", () => {
  const job = (id: string, score: number, status: string | null = null) => ({ id, status, match: { score } });
  it("picks untouched strong matches, best first", () => {
    const picked = pickCandidates([job("a", 60), job("b", 90), job("c", 95, "saved"), job("d", 20), job("e", 70)]);
    expect(picked.map((j) => j.id)).toEqual(["b", "e", "a"]);
    expect(pickCandidates(Array.from({ length: 9 }, (_, i) => job(String(i), 80))).length).toBe(AUTOPILOT.perRun);
  });
  it("only saved jobs with a ready pack wait for approval", () => {
    expect(isAwaitingApproval({ status: "saved", cover_letter: "Dear" })).toBe(true);
    expect(isAwaitingApproval({ status: "saved", cover_letter: " " })).toBe(false);
    expect(isAwaitingApproval({ status: "applied", cover_letter: "Dear" })).toBe(false);
  });
});

describe("CV layout and templates", () => {
  it("keeps the user's section order and headings, and adds missing sections at the end", async () => {
    const { parseMasterCv } = await import("@/lib/cv-schema");
    const r = parseMasterCv({ ...SAMPLE_CV, layout: { order: ["experience", "skills", "experience"], titles: { skills: "Tools I Use" }, template: "modern" } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cv.layout.order.slice(0, 2)).toEqual(["experience", "skills"]);
    expect(r.cv.layout.order).toHaveLength(6);
    expect(r.cv.layout.titles.skills).toBe("Tools I Use");
    expect(r.cv.layout.template).toBe("modern");
  });
  it("old CVs without a layout and unknown templates fall back to classic", async () => {
    const { parseMasterCv } = await import("@/lib/cv-schema");
    const old: Record<string, unknown> = { ...SAMPLE_CV };
    delete old.layout;
    const r = parseMasterCv(old);
    expect(r.ok && r.cv.layout.template).toBe("classic");
    const odd = parseMasterCv({ ...SAMPLE_CV, layout: { template: "fancy" } });
    expect(odd.ok && odd.cv.layout.template).toBe("classic");
  });
});

describe("repairing an imported CV", () => {
  it("adds https:// to bare links and drops ones that aren't links", async () => {
    const { fixUrl, repairImportedCv } = await import("@/lib/cv-builder");
    const { parseMasterCv } = await import("@/lib/cv-schema");
    expect(fixUrl("github.com/nayab/documind")).toBe("https://github.com/nayab/documind");
    expect(fixUrl("www.example.com")).toBe("https://www.example.com");
    expect(fixUrl("Live demo")).toBe("");
    const raw = {
      contact: { name: "N Z", links: [{ label: "github.com/nz", url: "github.com/nz" }, { label: "LinkedIn", url: "LinkedIn" }] },
      projects: [{ name: "A", link: "https://a.dev" }, { name: "B", link: "github.com/nz/b", bullets: ["x".repeat(400)] }, { name: "", link: "x" }],
      layout: { order: ["projects"], titles: {} },
    };
    const r = parseMasterCv(repairImportedCv(raw));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cv.contact.links).toEqual([{ label: "github.com/nz", url: "https://github.com/nz" }]);
    expect(r.cv.projects.map((p) => p.link)).toEqual(["https://a.dev", "https://github.com/nz/b"]);
    expect(r.cv.projects[1].bullets[0]).toHaveLength(300);
    expect(r.cv.layout.order[0]).toBe("projects");
  });
});

describe("choosing projects for a role CV", () => {
  it("adds ideas without any label and lets the user drop or bring back their own projects", async () => {
    const { asIdea } = await import("@/lib/cv-builder");
    expect(asIdea({ name: "Chat App", note: "x", tech: [], link: "https://x.dev", bullets: [] }).note).toBe("");
    const role = baseRoleCv(SAMPLE_CV, "AI Engineer");
    const names = SAMPLE_CV.projects.map((p) => p.name);
    const cv = withSuggestions(role.cv, [{ name: "Chat App", note: "", tech: [], link: "", bullets: [] }], [names[4], names[1]], SAMPLE_CV);
    expect(cv.projects.map((p) => p.name)).toEqual(["Chat App", ...role.cv.projects.map((p) => p.name).filter((n) => n === names[1]), names[4]]);
    expect(cv.projects[0].note).toBe("");
  });
});

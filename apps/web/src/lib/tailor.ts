import { cvText, type Experience, type MasterCv, type Project } from "./cv-schema";
import { findSkills } from "./skills";

/**
 * Tailors the master CV to one job WITHOUT inventing anything: it only chooses, orders and trims items
 * that already exist. Each change is recorded so the user can see exactly what was done.
 */

export type TailorJob = {
  title: string;
  company: string;
  skills: string[];
  description?: string | null;
};

export type TailoredCv = {
  cv: MasterCv;
  changes: string[];
  matchedSkills: string[];
};

export const LIMITS = { projects: 4, projectBullets: 3, experienceBullets: 3 } as const;

const STOP = new Set([
  "and", "the", "for", "with", "remote", "senior", "junior", "lead", "staff", "engineer", "developer", "software",
  "entry", "level", "mid", "full", "time", "part", "contract", "intern", "internship", "role", "team", "work",
]);

function keywords(title: string): string[] {
  return [...new Set(title.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length >= 3 && !STOP.has(w)))];
}

function relevance(textParts: string[], jobSkills: Set<string>, titleWords: string[]): { score: number; hits: string[] } {
  const body = textParts.join(" ");
  const hits = findSkills(body).filter((s) => jobSkills.has(s));
  const lower = body.toLowerCase();
  const titleHits = titleWords.filter((w) => lower.includes(w)).length;
  return { score: hits.length * 3 + titleHits, hits };
}

function sortBullets(bullets: string[], jobSkills: Set<string>, titleWords: string[]): string[] {
  return bullets
    .map((b, i) => ({ b, i, s: relevance([b], jobSkills, titleWords).score }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .map((x) => x.b);
}

export function tailorCv(master: MasterCv, job: TailorJob): TailoredCv {
  const jobSkills = new Set(job.skills);
  const titleWords = keywords(job.title);
  const changes: string[] = [];

  // Projects: most relevant first, keep the top few so the CV stays one page.
  const rankedProjects = master.projects
    .map((p, i) => ({ p, i, ...relevance([p.name, ...p.tech, ...p.bullets], jobSkills, titleWords) }))
    .sort((a, b) => b.score - a.score || a.i - b.i);
  const keptProjects: Project[] = rankedProjects.slice(0, LIMITS.projects).map(({ p }) => ({
    ...p,
    bullets: sortBullets(p.bullets, jobSkills, titleWords).slice(0, LIMITS.projectBullets),
  }));
  const first = rankedProjects[0];
  if (first && first.i !== 0 && first.score > 0) {
    changes.push(`Moved “${first.p.name}” to the top of Projects${first.hits.length ? ` (uses ${first.hits.join(", ")})` : ""}.`);
  }
  for (const dropped of rankedProjects.slice(LIMITS.projects)) {
    changes.push(`Left out “${dropped.p.name}”: least related to this job, to keep the CV to one page.`);
  }

  // Experience: keep the original (time) order that recruiters expect; put the most relevant bullets first.
  const keptExperience: Experience[] = master.experience.map((e) => {
    const bullets = sortBullets(e.bullets, jobSkills, titleWords);
    if (bullets[0] !== e.bullets[0]) changes.push(`Put the most relevant point first under “${e.role}”.`);
    return { ...e, bullets: bullets.slice(0, LIMITS.experienceBullets) };
  });

  // Skills: groups and items the job asks for come first.
  const skills = master.skills
    .map((g, i) => {
      const matched = g.items.filter((item) => findSkills(item).some((s) => jobSkills.has(s)));
      const items = [...matched, ...g.items.filter((item) => !matched.includes(item))];
      return { g: { ...g, items }, i, n: matched.length };
    })
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.g);
  const masterSkills = findSkills(cvText(master));
  const matchedSkills = job.skills.filter((s) => masterSkills.includes(s));
  if (matchedSkills.length) changes.push(`Listed the skills this job asks for first: ${matchedSkills.join(", ")}.`);

  // Summary: fill in the company name where the master summary has {company}.
  let summary = master.summary;
  if (summary.includes("{company}")) {
    summary = summary.replaceAll("{company}", job.company);
    changes.push(`Named ${job.company} in the summary.`);
  }

  if (!changes.length) changes.push("Your master CV already fits this job well; nothing was moved.");

  return {
    cv: { ...master, summary, projects: keptProjects, experience: keptExperience, skills },
    changes,
    matchedSkills,
  };
}

/** Skills mentioned in `text` that the master CV never mentions: used to catch invented claims. */
export function unsupportedSkills(text: string, master: MasterCv): string[] {
  const known = new Set(findSkills(cvText(master)));
  return findSkills(text).filter((s) => !known.has(s));
}

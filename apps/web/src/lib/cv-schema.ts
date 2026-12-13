import { z } from "zod";

/**
 * The master CV: every true fact about the user, stored once. Tailored CVs are built only by choosing and
 * ordering items from here, never by inventing new ones. Limits keep it to roughly what fits a CV.
 */

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => text(max).optional().default("");
const httpUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^https?:\/\/[^\s]+$/i.test(v), "Links must start with http:// or https://");
const lines = (maxItems: number, maxLen = 300) => z.array(text(maxLen)).max(maxItems).default([]).transform((a) => a.filter(Boolean));

export const ContactSchema = z.object({
  name: text(120).min(1, "Add your name"),
  email: optionalText(254),
  phone: optionalText(40),
  location: optionalText(120),
  links: z.array(z.object({ label: text(40), url: httpUrl })).max(5).default([]),
});

export const EducationSchema = z.object({
  school: text(160).min(1),
  degree: optionalText(160),
  location: optionalText(120),
  dates: optionalText(60),
  details: lines(4),
});

export const ExperienceSchema = z.object({
  role: text(160).min(1),
  org: optionalText(160),
  location: optionalText(120),
  dates: optionalText(60),
  bullets: lines(6),
});

export const ProjectSchema = z.object({
  name: text(160).min(1),
  note: optionalText(80),
  tech: lines(10, 40),
  link: z.union([httpUrl, z.literal("")]).optional().default(""),
  bullets: lines(4),
});

export const SkillGroupSchema = z.object({
  group: text(60).min(1),
  items: lines(25, 60),
});

export const ExtraSchema = z.object({
  title: text(120).min(1),
  text: optionalText(300),
});

export const MasterCvSchema = z.object({
  contact: ContactSchema,
  summary: optionalText(900),
  education: z.array(EducationSchema).max(5).default([]),
  experience: z.array(ExperienceSchema).max(8).default([]),
  projects: z.array(ProjectSchema).max(10).default([]),
  skills: z.array(SkillGroupSchema).max(8).default([]),
  extrasTitle: optionalText(60),
  extras: z.array(ExtraSchema).max(6).default([]),
});

export type MasterCv = z.infer<typeof MasterCvSchema>;
export type Project = z.infer<typeof ProjectSchema>;
export type Experience = z.infer<typeof ExperienceSchema>;

export const EMPTY_MASTER_CV: MasterCv = {
  contact: { name: "", email: "", phone: "", location: "", links: [] },
  summary: "",
  education: [],
  experience: [],
  projects: [],
  skills: [],
  extrasTitle: "Leadership & Communication",
  extras: [],
};

/** Validate unknown input (a form post, the database, an LLM reply). Returns the first problem in plain words. */
export function parseMasterCv(input: unknown): { ok: true; cv: MasterCv } | { ok: false; error: string } {
  const result = MasterCvSchema.safeParse(input);
  if (result.success) return { ok: true, cv: result.data };
  const issue = result.error.issues[0];
  const where = issue.path.join(" → ");
  return { ok: false, error: where ? `${where}: ${issue.message}` : issue.message };
}

/** All the text in a CV, for checking that generated text only mentions skills the user really has. */
export function cvText(cv: MasterCv): string {
  return [
    cv.summary,
    ...cv.education.flatMap((e) => [e.school, e.degree, ...e.details]),
    ...cv.experience.flatMap((e) => [e.role, e.org, ...e.bullets]),
    ...cv.projects.flatMap((p) => [p.name, p.note, ...p.tech, ...p.bullets]),
    ...cv.skills.flatMap((g) => [g.group, ...g.items]),
    ...cv.extras.flatMap((x) => [x.title, x.text]),
  ].join("\n");
}

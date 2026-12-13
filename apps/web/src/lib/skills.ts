/**
 * Skill names and the patterns used to find them in text. This list mirrors `SKILLS` in
 * services/worker/jobpilot/classify.py (a worker test checks the two stay identical), so a skill found
 * in a job by the worker is the same skill found in a CV here.
 */
export const SKILL_PATTERNS: [string, string][] = [
  ["JavaScript", "javascript|js|es6"],
  ["TypeScript", "typescript|ts"],
  ["React", "react(?:\\.js|js)?"],
  ["Next.js", "next\\.?js"],
  ["Vue", "vue(?:\\.js)?"],
  ["Angular", "angular"],
  ["HTML/CSS", "html5?|css3?"],
  ["Tailwind", "tailwind(?:css)?"],
  ["Node.js", "node(?:\\.js|js)?"],
  ["Python", "python"],
  ["Django", "django"],
  ["FastAPI", "fastapi"],
  ["Flask", "flask"],
  ["Java", "java"],
  ["Spring", "spring boot|spring framework|spring mvc|java spring"],
  ["Go", "golang|go developer|go engineer"],
  ["Rust", "rust"],
  ["C#/.NET", "c#|\\.net|asp\\.net|dotnet"],
  ["PHP", "php|laravel"],
  ["Ruby", "ruby|rails"],
  ["Swift", "swift"],
  ["Kotlin", "kotlin"],
  ["Flutter", "flutter|dart"],
  ["React Native", "react native"],
  ["SQL", "sql|mysql|postgres(?:ql)?"],
  ["MongoDB", "mongo(?:db)?"],
  ["AWS", "aws|amazon web services"],
  ["GCP", "gcp|google cloud"],
  ["Azure", "azure"],
  ["Docker", "docker"],
  ["Kubernetes", "kubernetes|k8s"],
  ["CI/CD", "ci/cd|github actions|jenkins"],
  ["Git", "git|github|gitlab"],
  ["GraphQL", "graphql"],
  ["REST APIs", "restful|rest apis?"],
  ["LLMs", "llms?|openai|gpt|langchain|rag"],
  ["PyTorch", "pytorch"],
  ["TensorFlow", "tensorflow"],
  ["Figma", "figma"],
  ["Selenium/Cypress", "selenium|cypress|playwright"],
];

export const SKILL_NAMES = SKILL_PATTERNS.map(([name]) => name);

const COMPILED = SKILL_PATTERNS.map(
  ([name, pattern]) => [name, new RegExp(`(?<![a-z0-9])(?:${pattern})(?![a-z0-9])`, "i")] as const,
);

/** Skills mentioned in free text such as a pasted CV, in the canonical order. */
export function findSkills(text: string): string[] {
  const sample = text.slice(0, 20000);
  return COMPILED.filter(([, rx]) => rx.test(sample)).map(([name]) => name);
}

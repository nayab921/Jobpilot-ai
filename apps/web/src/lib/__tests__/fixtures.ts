import type { MasterCv } from "@/lib/cv-schema";

/** A fictional candidate used across tests. */
export const SAMPLE_CV: MasterCv = {
  contact: {
    name: "Sara Example",
    email: "sara@example.com",
    phone: "0300-0000000",
    location: "Lahore, Pakistan",
    links: [{ label: "github.com/sara", url: "https://github.com/sara" }],
  },
  summary: "Software engineering graduate focused on frontend and AI apps. Eager to build great products at {company}.",
  education: [{ school: "Example University", degree: "BS Software Engineering", location: "Lahore", dates: "2022 – 2026", details: ["CGPA 3.5/4.0"] }],
  experience: [
    {
      role: "Frontend Intern",
      org: "Acme Rail",
      location: "Rawalpindi",
      dates: "2026",
      bullets: ["Organised team meetings and wrote reports.", "Built React and Tailwind pages for a public portal."],
    },
  ],
  projects: [
    { name: "Irrigation Dashboard", note: "3rd position", tech: ["React", "Tailwind", "IoT"], link: "", bullets: ["Built a responsive dashboard.", "Showed live sensor data."] },
    { name: "DocuMind", note: "", tech: ["Next.js", "FastAPI", "Python", "LangChain"], link: "https://github.com/sara/documind", bullets: ["RAG app with page citations.", "Cut memory from 679 MB to 152 MB."] },
    { name: "Custom ML Model", note: "", tech: ["Python", "Machine Learning"], link: "", bullets: ["Trained a classifier."] },
    { name: "CI/CD Monitoring", note: "", tech: ["Docker", "Jenkins", "AWS"], link: "", bullets: ["Automated deployments."] },
    { name: "Portfolio Site", note: "", tech: ["HTML", "CSS"], link: "", bullets: ["Personal website."] },
  ],
  skills: [
    { group: "DevOps", items: ["Docker", "Jenkins"] },
    { group: "Frontend", items: ["HTML5", "CSS3", "React", "Next.js", "Tailwind CSS"] },
    { group: "Programming", items: ["Python", "MySQL", "Git"] },
  ],
  extrasTitle: "Leadership",
  extras: [{ title: "President, Literary Society", text: "Led a team of 20." }],
  layout: { order: ["summary", "education", "skills", "projects", "experience", "extras"], titles: {}, template: "classic" },
};

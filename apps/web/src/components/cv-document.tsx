import type { ReactNode } from "react";

import { DEFAULT_ORDER, type CvTemplate, type MasterCv, type SectionKey } from "@/lib/cv-schema";
import { safeUrl } from "@/lib/format";

const DEFAULT_TITLES: Record<SectionKey, string> = {
  summary: "Professional Summary",
  education: "Education",
  skills: "Technical Skills",
  projects: "Projects",
  experience: "Experience",
  extras: "Activities",
};

/**
 * The CV as an A4 page. Sections follow the order and headings of the user's own CV (learned when it was
 * uploaded), and one of three looks. All text is rendered as text (React escapes it).
 */
export function CvDocument({ cv, template, className = "" }: { cv: MasterCv; template?: CvTemplate; className?: string }) {
  const c = cv.contact;
  const contact = [c.location, c.phone, c.email].filter(Boolean);
  const layout = cv.layout ?? { order: DEFAULT_ORDER, titles: {}, template: "classic" as CvTemplate };
  const look = template ?? layout.template ?? "classic";
  const title = (key: SectionKey) =>
    (layout.titles[key] || (key === "extras" ? cv.extrasTitle : "") || DEFAULT_TITLES[key]);

  const sections: Record<SectionKey, ReactNode> = {
    summary: cv.summary ? (
        <section key="summary">
          <h2>{title("summary")}</h2>
          <p>{cv.summary}</p>
        </section>
      ) : null,
    education: cv.education.length ? (
        <section key="education">
          <h2>{title("education")}</h2>
          {cv.education.map((e, i) => (
            <div key={i} className="cv-item">
              <div className="cv-row">
                <strong>{e.school}</strong>
                <span>{e.location}</span>
              </div>
              <div className="cv-row">
                <strong>{e.degree}</strong>
                <span>{e.dates}</span>
              </div>
              {e.details.map((d, j) => (
                <p key={j}>{d}</p>
              ))}
            </div>
          ))}
        </section>
      ) : null,
    skills: cv.skills.length ? (
        <section key="skills">
          <h2>{title("skills")}</h2>
          <ul className="cv-plain">
            {cv.skills.map((g, i) => (
              <li key={i}>
                <strong>{g.group}:</strong> {g.items.join(", ")}.
              </li>
            ))}
          </ul>
        </section>
      ) : null,
    projects: cv.projects.length ? (
        <section key="projects">
          <h2>{title("projects")}</h2>
          {cv.projects.map((p, i) => {
            const link = safeUrl(p.link);
            return (
              <div key={i} className="cv-item">
                <div className="cv-row">
                  <strong>
                    {p.name}
                    {p.note ? ` (${p.note})` : ""}
                  </strong>
                  <em>{p.tech.join(", ")}</em>
                </div>
                {link ? <p className="cv-link">{link.replace(/^https?:\/\//, "").replace(/\/$/, "")}</p> : null}
                {p.bullets.length ? (
                  <ul>
                    {p.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </section>
      ) : null,
    experience: cv.experience.length ? (
        <section key="experience">
          <h2>{title("experience")}</h2>
          {cv.experience.map((x, i) => (
            <div key={i} className="cv-item">
              <div className="cv-row">
                <strong>{x.role}</strong>
                <span>{x.dates}</span>
              </div>
              <div className="cv-row">
                <em>{x.org}</em>
                <em>{x.location}</em>
              </div>
              {x.bullets.length ? (
                <ul>
                  {x.bullets.map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </section>
      ) : null,
    extras: cv.extras.length ? (
        <section key="extras">
          <h2>{title("extras")}</h2>
          <ul>
            {cv.extras.map((x, i) => (
              <li key={i}>
                <strong>{x.title}</strong>
                {x.text ? `: ${x.text}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null,
  };

  return (
    <article className={`cv-paper cv-${look} ${className}`} aria-label={`CV of ${c.name || "the candidate"}`}>
      <h1>{c.name || "Your name"}</h1>
      <p className="cv-contact">
        {[...contact, ...c.links.map((l) => l.label || l.url)].join("  |  ")}
      </p>
      {layout.order.map((key) => sections[key])}
    </article>
  );
}

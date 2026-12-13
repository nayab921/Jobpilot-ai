import type { MasterCv } from "@/lib/cv-schema";
import { safeUrl } from "@/lib/format";

/** The CV as an A4 page in the LaTeX style. All text is rendered as text (React escapes it). */
export function CvDocument({ cv, className = "" }: { cv: MasterCv; className?: string }) {
  const c = cv.contact;
  const contact = [c.location, c.phone, c.email].filter(Boolean);
  return (
    <article className={`cv-paper ${className}`} aria-label={`CV of ${c.name || "the candidate"}`}>
      <h1>{(c.name || "Your name").toUpperCase()}</h1>
      <p className="cv-contact">
        {[...contact, ...c.links.map((l) => l.label || l.url)].join("  |  ")}
      </p>

      {cv.summary ? (
        <section>
          <h2>PROFESSIONAL SUMMARY</h2>
          <p>{cv.summary}</p>
        </section>
      ) : null}

      {cv.education.length ? (
        <section>
          <h2>EDUCATION</h2>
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
      ) : null}

      {cv.skills.length ? (
        <section>
          <h2>TECHNICAL SKILLS</h2>
          <ul className="cv-plain">
            {cv.skills.map((g, i) => (
              <li key={i}>
                <strong>{g.group}:</strong> {g.items.join(", ")}.
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {cv.projects.length ? (
        <section>
          <h2>PROJECTS</h2>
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
      ) : null}

      {cv.experience.length ? (
        <section>
          <h2>EXPERIENCE</h2>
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
      ) : null}

      {cv.extras.length ? (
        <section>
          <h2>{(cv.extrasTitle || "Activities").toUpperCase()}</h2>
          <ul>
            {cv.extras.map((x, i) => (
              <li key={i}>
                <strong>{x.title}</strong>
                {x.text ? `: ${x.text}` : ""}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

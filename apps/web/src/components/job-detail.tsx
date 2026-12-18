import { ArrowLeft, ExternalLink, FileText, MapPin, Send, UserRound } from "lucide-react";
import Link from "next/link";

import { CompanyLogo } from "@/components/company-logo";
import { EligibilityBadge } from "@/components/eligibility-badge";
import { JobActions } from "@/components/job-actions";
import { MatchBreakdown } from "@/components/match-breakdown";
import { getJob } from "@/lib/data";
import {
  ELIGIBILITY_INFO,
  FIELD_LABELS,
  LEVEL_LABELS,
  exactDate,
  formatSalary,
  safeUrl,
  sourceLabel,
  timeAgo,
} from "@/lib/format";

export async function JobDetail({ id, closeHref }: { id: string; closeHref: string }) {
  const job = await getJob(id);
  if (!job) {
    return (
      <div className="p-8">
        <p className="font-display text-[18px] font-semibold">This job is no longer available</p>
        <p className="mt-1 text-ink-soft">It may have closed or been removed by the job board.</p>
        <Link href={closeHref} className="mt-4 inline-block font-medium text-green-strong">
          Back to the list
        </Link>
      </div>
    );
  }

  const postingUrl = safeUrl(job.url);
  const salary = formatSalary(job.salary_min, job.salary_max, job.salary_currency, job.salary_period);
  const facts: [string, string][] = [
    ["Posted", `${exactDate(job.posted_at)} (${timeAgo(job.posted_at)})`],
    ["Level", LEVEL_LABELS[job.seniority]],
    ["Fields", job.fields.map((f) => FIELD_LABELS[f]).join(", ")],
    ...(job.employment_type ? [["Type", job.employment_type] as [string, string]] : []),
    ...(salary ? [["Salary", salary] as [string, string]] : []),
    ...(job.expires_at ? [["Closes", exactDate(job.expires_at)] as [string, string]] : []),
    ["Source", sourceLabel(job.source)],
  ];

  return (
    <article className="panel-in flex flex-col gap-6 p-5 sm:p-8" aria-labelledby="job-title">
      <Link
        href={closeHref}
        scroll={false}
        className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink lg:hidden"
      >
        <ArrowLeft size={15} /> All jobs
      </Link>

      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <CompanyLogo name={job.company} src={job.company_logo} size={48} />
          <p className="text-[15px] font-medium text-ink-soft">{job.company}</p>
        </div>
        <h2 id="job-title" className="font-display text-[28px] leading-[1.15] font-semibold tracking-[-0.015em] text-balance">
          {job.title}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <EligibilityBadge value={job.eligibility} size="md" />
          {job.location_text ? (
            <span className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-soft">
              <MapPin size={14} aria-hidden="true" /> {job.location_text}
            </span>
          ) : null}
        </div>
        <p className="max-w-[60ch] text-[13.5px] text-muted">{ELIGIBILITY_INFO[job.eligibility].help}</p>
      </header>

      <div className="flex flex-wrap items-start gap-2">
        <Link
          href={`/tailor/${job.id}`}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-green px-4 text-[14px] font-semibold text-white hover:bg-green-strong dark:text-paper"
        >
          <FileText size={15} aria-hidden="true" /> Tailor CV &amp; apply
        </Link>
        {postingUrl ? (
          <a
            href={postingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[14px] font-medium text-ink-soft hover:text-ink"
          >
            Open job on {sourceLabel(job.source)} <ExternalLink size={15} aria-hidden="true" />
          </a>
        ) : null}
        <JobActions jobId={job.id} status={job.status ?? null} />
      </div>

      {job.match ? (
        <MatchBreakdown match={job.match} />
      ) : (
        <Link
          href="/profile"
          className="flex items-center gap-3 rounded-xl border border-line bg-paper p-4 text-[14px] text-ink-soft hover:border-green"
        >
          <UserRound size={18} className="shrink-0 text-green" />
          <span>
            <span className="font-medium text-ink">See how well you match.</span> Add your skills in your profile to get a
            score and the skills you&apos;re missing.
          </span>
        </Link>
      )}

      <Link
        href={`/tailor/${job.id}`}
        className="flex items-center gap-3 rounded-xl border border-line bg-paper p-4 text-[14px] text-ink-soft hover:border-green"
      >
        <FileText size={18} className="shrink-0 text-green" />
        <span>
          <span className="font-medium text-ink">Tailor my CV for this job.</span> Your most relevant projects first, a
          one-page PDF, and a fact-checked cover letter.
        </span>
      </Link>
      <Link
        href={`/apply/${job.id}`}
        className="flex items-center gap-3 rounded-xl border border-line bg-paper p-4 text-[14px] text-ink-soft hover:border-green"
      >
        <Send size={18} className="shrink-0 text-green" />
        <span>
          <span className="font-medium text-ink">Prepare my application.</span> CV, cover letter and ready answers for the
          form, then track it after you apply.
        </span>
      </Link>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[14px]">
        {facts.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="text-ink-soft">{v}</dd>
          </div>
        ))}
      </dl>

      {job.skills.length ? (
        <section aria-labelledby="skills-title">
          <h3 id="skills-title" className="mb-2 font-display text-[15px] font-semibold">
            Skills mentioned
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {job.skills.map((s) => (
              <li key={s} className="rounded-md bg-sunken px-2 py-1 text-[13px] text-ink-soft">
                {s}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {job.description ? (
        <section aria-labelledby="desc-title">
          <h3 id="desc-title" className="mb-2 font-display text-[15px] font-semibold">
            Job description
          </h3>
          <p className="prose-job text-[14.5px]">{job.description}</p>
          <p className="mt-4 text-[12.5px] text-muted">
            Text copied from {sourceLabel(job.source)} for reading here. Always check the original posting before applying.
          </p>
        </section>
      ) : null}
    </article>
  );
}

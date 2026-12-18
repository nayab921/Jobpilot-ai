import { ArrowLeft, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CompanyLogo } from "@/components/company-logo";
import { EligibilityBadge } from "@/components/eligibility-badge";
import { getApplication, getJob, getMasterCv } from "@/lib/data";
import { exactDate, safeUrl, sourceLabel, timeAgo } from "@/lib/format";
import { aiConfigured } from "@/lib/groq";
import { STAGE_LABELS } from "@/lib/tracker";

import { ApplyPack } from "./apply-pack";

export const metadata: Metadata = { title: "Prepare application" };

async function Pack({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, master, app] = await Promise.all([getJob(id), getMasterCv(), getApplication(id)]);

  if (!job) {
    return (
      <div className="p-8">
        <p className="font-display text-[20px] font-semibold">This job is no longer available</p>
        <Link href="/" className="mt-3 inline-block font-medium text-green-strong">Back to jobs</Link>
      </div>
    );
  }
  if (!master) {
    return (
      <div className="flex max-w-[60ch] flex-col items-start gap-3 p-8">
        <FileText size={28} className="text-green" />
        <h1 className="font-display text-[26px] font-semibold">First, add your master CV</h1>
        <p className="text-ink-soft">The application pack is built from it: the tailored CV, the cover letter and your form answers.</p>
        <Link href="/cv" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Set up my master CV</Link>
      </div>
    );
  }

  return (
    <div className="grid gap-10 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,680px)_minmax(240px,300px)] lg:gap-14">
      <div className="flex min-w-0 flex-col gap-8">
        <div>
          <Link href={`/?job=${job.id}`} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink">
            <ArrowLeft size={15} /> Back to the job
          </Link>
          <h1 className="mt-3 font-display text-[24px] sm:text-[27px] leading-[1.1] font-semibold tracking-[-0.015em] text-balance">
            Apply to {job.company}
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-soft">Everything for this application in one place, in the order you need it.</p>
        </div>
        <ApplyPack
          jobId={job.id}
          status={app?.status ?? null}
          postingUrl={safeUrl(job.apply_url) ?? safeUrl(job.url)}
          source={sourceLabel(job.source)}
          aiReady={aiConfigured()}
          initialLetter={app?.cover_letter ?? ""}
          initialAnswers={app?.answers ?? {}}
        />
      </div>

      <aside className="order-first lg:order-none">
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 lg:sticky lg:top-8">
          <div className="flex items-center gap-3">
            <CompanyLogo name={job.company} src={job.company_logo} size={44} />
            <div className="min-w-0">
              <p className="font-display text-[16px] leading-tight font-semibold">{job.title}</p>
              <p className="text-[13.5px] text-ink-soft">{job.company}</p>
            </div>
          </div>
          <EligibilityBadge value={job.eligibility} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13.5px]">
            <dt className="text-muted">Posted</dt>
            <dd title={exactDate(job.posted_at)}>{timeAgo(job.posted_at)}</dd>
            {job.match ? (
              <>
                <dt className="text-muted">Match</dt>
                <dd className="tabular-nums">{job.match.score} / 100</dd>
              </>
            ) : null}
            <dt className="text-muted">Status</dt>
            <dd>{app?.status ? STAGE_LABELS[app.status] : "Not tracked yet"}</dd>
            {app?.applied_at ? (
              <>
                <dt className="text-muted">Applied</dt>
                <dd>{exactDate(app.applied_at)}</dd>
              </>
            ) : null}
          </dl>
          {job.match?.missing.length ? (
            <p className="border-t border-line pt-3 text-[13px] text-ink-soft">
              Not on your CV: {job.match.missing.join(", ")}. Don&apos;t claim these in the form.
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

export default function ApplyPage(props: PageProps<"/apply/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Preparing your application pack…</p>}>
      <Pack params={props.params} />
    </Suspense>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";

import { AUTOPILOT, isAwaitingApproval } from "@/lib/autopilot";
import { getApplications, getJob, getMasterCv } from "@/lib/data";
import { safeUrl, sourceLabel } from "@/lib/format";

import { ApprovalQueue, type QueueItem } from "./approval-queue";

export const metadata: Metadata = { title: "Autopilot" };

async function Queue() {
  const [{ apps }, master] = await Promise.all([getApplications(), getMasterCv()]);
  const waiting = apps.filter(isAwaitingApproval).slice(0, 20);
  const items: QueueItem[] = (
    await Promise.all(
      waiting.map(async (app) => {
        const job = await getJob(app.job.id);
        if (!job) return null;
        return {
          id: job.id,
          title: job.title,
          company: job.company,
          source: sourceLabel(job.source),
          score: job.match?.score ?? null,
          matched: job.match?.matched ?? [],
          url: safeUrl(job.apply_url) ?? safeUrl(job.url),
          coverLetter: app.cover_letter ?? "",
          answers: app.answers ?? {},
        } satisfies QueueItem;
      }),
    )
  ).filter((x): x is QueueItem => x !== null);
  items.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  return <ApprovalQueue items={items} hasCv={Boolean(master)} autoFill={items.length < AUTOPILOT.enoughWaiting} />;
}

export default function AutopilotPage() {
  return (
    <div className="px-5 py-8 sm:px-8">
      <h1 className="font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] sm:text-[27px]">Autopilot</h1>
      <p className="mt-3 max-w-[72ch] text-[14.5px] text-ink-soft">
        JobPilot picks your best new matches and prepares each application by itself: a CV tailored to the job, a cover
        letter and answers to the usual form questions, all checked against your CV. You only approve. Approving opens the
        job with the cover letter copied, so you paste, upload the CV and press submit.
      </p>
      <Suspense fallback={<div className="mt-8 h-64 animate-pulse rounded-xl bg-sunken" />}>
        <Queue />
      </Suspense>
    </div>
  );
}

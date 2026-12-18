import { ArrowLeft, ExternalLink, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CvDocument } from "@/components/cv-document";
import { getJob, getMasterCv } from "@/lib/data";
import { safeUrl, sourceLabel } from "@/lib/format";
import { aiConfigured } from "@/lib/groq";
import { toLatex } from "@/lib/latex";
import { tailorCv } from "@/lib/tailor";

import { ProjectIdeasPanel } from "./project-ideas";
import { CoverLetterPanel, CvActions, OnePageCheck } from "./tailor-tools";

export const metadata: Metadata = { title: "Tailored CV" };

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "cv";
}

async function Tailored({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, master] = await Promise.all([getJob(id), getMasterCv()]);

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
        <p className="text-ink-soft">
          JobPilot builds each tailored CV from your master CV: every true fact about you, entered once. It takes about 10
          minutes, or a few seconds if your CV text is on your profile.
        </p>
        <Link href="/cv" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Set up my master CV</Link>
      </div>
    );
  }

  const tailored = tailorCv(master, job);
  const fileBase = `${slug(master.contact.name)}-${slug(job.company)}`;
  const postingUrl = safeUrl(job.url);

  return (
    <div className="grid gap-8 px-5 py-8 sm:px-8 xl:grid-cols-[auto_minmax(0,1fr)]">
      <div className="flex flex-col gap-3 print:block">
        {/* Scaled for the screen; printed at full A4 size. */}
        <div className="h-[calc(297mm*0.5)] w-[calc(210mm*0.5)] overflow-hidden rounded-md shadow-[0_1px_2px_rgba(0,0,0,.08),0_8px_28px_rgba(19,32,27,.10)] sm:h-[calc(297mm*0.78)] sm:w-[calc(210mm*0.78)] print:h-auto print:w-auto print:overflow-visible print:shadow-none">
          <div className="cv-print origin-top-left scale-[0.5] sm:scale-[0.78]">
            <CvDocument cv={tailored.cv} />
          </div>
        </div>
      </div>

      <div className="flex max-w-[640px] flex-col gap-7">
        <div>
          <Link href={`/?job=${job.id}`} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink">
            <ArrowLeft size={15} /> Back to the job
          </Link>
          <h1 className="mt-3 font-display text-[24px] sm:text-[27px] leading-[1.15] font-semibold tracking-[-0.015em] text-balance">
            Your CV for {job.title}
          </h1>
          <p className="mt-1 text-[15px] text-ink-soft">{job.company}</p>
        </div>

        <OnePageCheck />
        <CvActions latex={toLatex(tailored.cv)} fileBase={fileBase} />
        <p className="-mt-4 text-[12.5px] text-muted">
          “Save as PDF” opens your browser&apos;s print window: choose “Save as PDF”, paper A4, margins none. The LaTeX file opens in
          Overleaf.
        </p>

        <section aria-labelledby="changes-title">
          <h2 id="changes-title" className="mb-2 font-display text-[17px] font-semibold">What changed for this job</h2>
          <ul className="flex flex-col gap-1.5 text-[14px] text-ink-soft">
            {tailored.changes.map((c) => (
              <li key={c} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green" aria-hidden="true" />
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-muted">
            Nothing new was written into your CV: every line comes from your master CV.
            {job.match?.missing.length ? ` Skills this job wants that your CV doesn't show: ${job.match.missing.join(", ")}.` : ""}
          </p>
        </section>

        <CoverLetterPanel jobId={job.id} fileBase={fileBase} aiReady={aiConfigured()} />

        <ProjectIdeasPanel jobId={job.id} aiReady={aiConfigured()} />

        {postingUrl ? (
          <a href={postingUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex h-10 w-fit items-center gap-2 rounded-lg border border-line px-3.5 text-[14px] font-medium text-ink-soft hover:text-ink">
            Open the job on {sourceLabel(job.source)} to apply <ExternalLink size={15} />
          </a>
        ) : null}
      </div>
    </div>
  );
}

export default function TailorPage(props: PageProps<"/tailor/[id]">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Tailoring your CV…</p>}>
      <Tailored params={props.params} />
    </Suspense>
  );
}

import { ArrowLeft, FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { getMasterCv } from "@/lib/data";

import { RoleCvBuilder } from "./role-cv-builder";

export const metadata: Metadata = { title: "CV for a role" };

async function Builder() {
  const master = await getMasterCv();
  if (!master) {
    return (
      <div className="mt-8 flex max-w-[60ch] flex-col items-start gap-3">
        <FileText size={28} className="text-green" />
        <p className="text-ink-soft">First upload your CV PDF on the Master CV page. It takes a few seconds.</p>
        <Link href="/cv" className="rounded-lg bg-green px-4 py-2.5 font-semibold text-white dark:text-paper">Upload my CV</Link>
      </div>
    );
  }
  return <RoleCvBuilder master={master} />;
}

export default function RoleCvPage() {
  return (
    <div className="px-5 py-8 sm:px-8">
      <Link href="/cv" className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-muted hover:text-ink">
        <ArrowLeft size={15} /> Master CV
      </Link>
      <h1 className="mt-3 font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] sm:text-[27px]">Make a CV for a role</h1>
      <p className="mt-3 max-w-[70ch] text-[14.5px] text-ink-soft">
        Name the role. Your name, contact, education and experience stay exactly as they are; AI writes a summary for the
        role, picks your best projects for it, and suggests new projects you could build.
      </p>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-xl bg-sunken" />}>
        <Builder />
      </Suspense>
    </div>
  );
}

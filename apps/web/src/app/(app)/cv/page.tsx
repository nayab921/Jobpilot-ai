import type { Metadata } from "next";
import { Suspense } from "react";

import { EMPTY_MASTER_CV, type MasterCv } from "@/lib/cv-schema";
import { getMasterCv, getProfile } from "@/lib/data";

import { CvEditor } from "./cv-editor";

export const metadata: Metadata = { title: "Master CV" };

async function LoadedEditor() {
  const [master, profile] = await Promise.all([getMasterCv(), getProfile()]);
  // First visit: start from what the profile already knows.
  const initial: MasterCv = master ?? {
    ...EMPTY_MASTER_CV,
    contact: { ...EMPTY_MASTER_CV.contact, name: profile?.full_name ?? "" },
    summary: profile?.headline ?? "",
    skills: profile?.skills.length ? [{ group: "Skills", items: profile.skills }] : [],
  };
  return <CvEditor initial={initial} hasCvText={Boolean(profile?.cv_text?.trim())} />;
}

export default function MasterCvPage() {
  return (
    <div className="px-5 pt-8 sm:px-8">
      <h1 className="font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] sm:text-[27px]">Master CV</h1>
      <p className="mt-3 max-w-[70ch] text-[14.5px] text-ink-soft">
        Everything true about you, in one place. Each tailored CV is made only by choosing and ordering items from here, so
        nothing is ever invented. Only you can see it.
      </p>
      <Suspense fallback={<div className="mt-8 h-96 animate-pulse rounded-xl bg-sunken" />}>
        <LoadedEditor />
      </Suspense>
    </div>
  );
}

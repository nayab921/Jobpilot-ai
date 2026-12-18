import type { Metadata } from "next";
import { Suspense } from "react";

import { getProfile } from "@/lib/data";
import { EMPTY_PROFILE } from "@/lib/match";

import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

async function LoadedForm() {
  const profile = (await getProfile()) ?? EMPTY_PROFILE;
  return <ProfileForm profile={profile} />;
}

export default function ProfilePage() {
  return (
    <div className="max-w-[960px] px-5 pt-8 sm:px-8">
      <h1 className="font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] sm:text-[27px]">
        Your profile
      </h1>
      <p className="mt-3 max-w-[64ch] text-[14.5px] text-ink-soft">
        Add your skills, fields and levels to get a match score on every job. Only you can see this page.
      </p>
      <Suspense fallback={<div className="mt-10 h-64 animate-pulse rounded-xl bg-sunken" />}>
        <LoadedForm />
      </Suspense>
    </div>
  );
}

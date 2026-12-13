import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { isDemoMode } from "@/lib/config";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  if (isDemoMode()) redirect("/");
  return (
    <>
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Welcome back</h1>
      <p className="mt-2 mb-7 text-[14.5px] text-ink-soft">Sign in to see today&apos;s jobs and your saved list.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}

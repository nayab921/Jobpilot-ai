import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Logo } from "@/components/logo";
import { isDemoMode } from "@/lib/config";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  if (isDemoMode()) redirect("/");
  return (
    <main className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-[380px]">
        <Logo />
        <h1 className="mt-8 font-display text-[28px] leading-tight font-semibold tracking-[-0.015em]">
          Sign in to your job search
        </h1>
        <p className="mt-2 mb-6 text-[14.5px] text-ink-soft">
          This is a private dashboard. Only e-mails on its allow-list can open it.
        </p>
        <LoginForm />
      </div>
    </main>
  );
}

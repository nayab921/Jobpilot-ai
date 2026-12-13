"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { Captcha, FormMessage, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";

import { signUpAction } from "../actions";
import { EMPTY } from "../state";

export default function SignUpPage() {
  const [state, action, pending] = useActionState(signUpAction, EMPTY);

  if (state.ok) {
    return (
      <div className="flex flex-col items-start gap-4">
        <MailCheck size={34} className="text-green" aria-hidden="true" />
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Check your inbox</h1>
        <p className="text-[15px] text-ink-soft">{state.info}</p>
        <p className="text-[13.5px] text-muted">
          No e-mail after a few minutes? Check the spam folder, or try signing in to send the link again.
        </p>
        <Link href="/login" className="mt-2 font-medium text-green-strong hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Create your account</h1>
      <p className="mt-2 mb-7 text-[14.5px] text-ink-soft">Free. We&apos;ll send a link to confirm your e-mail.</p>
      <form action={action} className="flex flex-col gap-4">
        <TextField label="Full name" name="full_name" autoComplete="name" maxLength={120} />
        <TextField label="E-mail" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        <PasswordField label="Password" autoComplete="new-password" showStrength />
        <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" />
        <Captcha />
        <FormMessage error={state.error} />
        <SubmitButton pending={pending}>Create account</SubmitButton>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-[14px] text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-green-strong hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

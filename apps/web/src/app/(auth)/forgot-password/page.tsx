"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Captcha, FormMessage, SubmitButton, TextField } from "@/components/auth/fields";

import { forgotPasswordAction } from "../actions";
import { EMPTY } from "../state";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(forgotPasswordAction, EMPTY);
  return (
    <>
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Reset your password</h1>
      <p className="mt-2 mb-7 text-[14.5px] text-ink-soft">
        Enter your account&apos;s e-mail and we&apos;ll send a link to choose a new password.
      </p>
      <form action={action} className="flex flex-col gap-4">
        <TextField label="E-mail" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        <Captcha />
        <FormMessage error={state.error} info={state.info} />
        <SubmitButton pending={pending}>Send reset link</SubmitButton>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-[14px] text-ink-soft">
        Remembered it?{" "}
        <Link href="/login" className="font-medium text-green-strong hover:underline">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

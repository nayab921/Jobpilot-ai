"use client";

import Link from "next/link";
import { useActionState } from "react";

import { Captcha, FormMessage, SubmitButton, TextField } from "@/components/auth/fields";

import { codeSignInAction } from "../../actions";
import { EMPTY } from "../../state";

export default function CodeLoginPage() {
  const [state, action, pending] = useActionState(codeSignInAction, { ...EMPTY, step: "email" as const });
  const codeStep = state.step === "code";
  return (
    <>
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Sign in with a code</h1>
      <p className="mt-2 mb-7 text-[14.5px] text-ink-soft">
        No password needed. We&apos;ll e-mail you a 6-digit code that works once.
      </p>
      <form action={action} className="flex flex-col gap-4">
        {codeStep ? (
          <TextField
            key="code"
            label="6-digit code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            required
            autoFocus
          />
        ) : (
          <TextField key="email" label="E-mail" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        )}
        {codeStep ? null : <Captcha />}
        <FormMessage error={state.error} info={state.info} />
        <SubmitButton pending={pending}>{codeStep ? "Sign in" : "Send me a code"}</SubmitButton>
      </form>
      <p className="mt-6 border-t border-line pt-5 text-[14px] text-ink-soft">
        <Link href="/login" className="font-medium text-green-strong hover:underline">
          Sign in with your password
        </Link>
      </p>
    </>
  );
}

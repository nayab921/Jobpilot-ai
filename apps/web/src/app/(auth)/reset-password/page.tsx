"use client";

import { useActionState } from "react";

import { FormMessage, PasswordField, SubmitButton } from "@/components/auth/fields";

import { resetPasswordAction } from "../actions";
import { EMPTY } from "../state";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(resetPasswordAction, EMPTY);
  return (
    <>
      <h1 className="font-display text-[30px] leading-tight font-semibold tracking-[-0.015em]">Choose a new password</h1>
      <p className="mt-2 mb-7 text-[14.5px] text-ink-soft">
        After you save it, you stay signed in here and are signed out on other devices.
      </p>
      <form action={action} className="flex flex-col gap-4">
        <PasswordField label="New password" autoComplete="new-password" showStrength />
        <PasswordField label="Confirm new password" name="confirm" autoComplete="new-password" />
        <FormMessage error={state.error} />
        <SubmitButton pending={pending}>Save new password</SubmitButton>
      </form>
    </>
  );
}

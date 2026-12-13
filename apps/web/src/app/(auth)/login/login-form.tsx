"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { Captcha, FormMessage, PasswordField, SubmitButton, TextField } from "@/components/auth/fields";

import { resendConfirmationAction, signInAction } from "../actions";
import { EMPTY } from "../state";

const NOTICES: Record<string, string> = {
  confirmed: "Your e-mail is confirmed. Sign in to continue.",
  "link-expired": "That link has expired or was already used. Sign in, or request a new link.",
  "signed-out": "You're signed out.",
};

export function LoginForm() {
  const params = useSearchParams();
  const notice = NOTICES[params.get("notice") ?? ""] ?? null;
  const [state, action, pending] = useActionState(signInAction, EMPTY);
  const [resend, resendAction, resending] = useActionState(resendConfirmationAction, EMPTY);

  return (
    <div className="flex flex-col gap-5">
      {notice && !state.error ? <FormMessage error={null} info={notice} /> : null}
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={params.get("next") ?? "/"} />
        <TextField label="E-mail" name="email" type="email" autoComplete="email" required defaultValue={state.email} />
        <PasswordField />
        <div className="-mt-1 text-right">
          <Link href="/forgot-password" className="text-[13.5px] font-medium text-green-strong hover:underline">
            Forgot password?
          </Link>
        </div>
        <Captcha />
        <FormMessage error={state.error} />
        <SubmitButton pending={pending}>Sign in</SubmitButton>
      </form>

      {state.canResend ? (
        <form action={resendAction} className="flex flex-col gap-2">
          <input type="hidden" name="email" value={state.email ?? ""} />
          <FormMessage error={resend.error} info={resend.info} />
          <button
            type="submit"
            disabled={resending}
            className="h-10 rounded-lg border border-line text-[14px] font-medium text-ink-soft hover:text-ink disabled:opacity-60"
          >
            Send the confirmation link again
          </button>
        </form>
      ) : null}

      <div className="flex flex-col gap-2 border-t border-line pt-5 text-[14px] text-ink-soft">
        <p>
          New here?{" "}
          <Link href="/signup" className="font-medium text-green-strong hover:underline">
            Create an account
          </Link>
        </p>
        <p>
          <Link href="/login/code" className="font-medium text-green-strong hover:underline">
            Sign in with a code by e-mail instead
          </Link>
        </p>
      </div>
    </div>
  );
}

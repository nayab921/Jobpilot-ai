"use client";

import { useActionState } from "react";

import { loginAction, type LoginState } from "./actions";

const INITIAL: LoginState = { step: "email", email: "", error: null, info: null };

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, INITIAL);
  const input =
    "h-11 w-full rounded-lg border border-line bg-paper px-3 text-[15px] focus:border-green focus:outline-none";

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.step === "email" ? (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-medium">E-mail</span>
          <input name="email" type="email" autoComplete="email" required defaultValue={state.email} className={input} />
        </label>
      ) : (
        <label className="flex flex-col gap-1.5">
          <span className="text-[13.5px] font-medium">6-digit code</span>
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            maxLength={10}
            className={`${input} tracking-[0.3em] tabular-nums`}
          />
        </label>
      )}

      {state.info ? <p className="text-[13.5px] text-ink-soft">{state.info}</p> : null}
      {state.error ? (
        <p role="alert" className="text-[13.5px] text-rose">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="h-11 rounded-lg bg-green text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper"
      >
        {pending ? "Please wait…" : state.step === "email" ? "Send me a code" : "Sign in"}
      </button>
    </form>
  );
}

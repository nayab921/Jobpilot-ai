"use client";

import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import Script from "next/script";
import { useId, useState } from "react";

import { passwordStrength } from "@/lib/auth-validation";

const inputClass =
  "h-11 w-full rounded-lg border border-line bg-paper px-3 text-[15px] placeholder:text-muted focus:border-green focus:outline-none aria-[invalid=true]:border-rose";

export function TextField(props: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  defaultValue?: string;
  required?: boolean;
  hint?: string;
  inputMode?: "numeric" | "email" | "text";
  maxLength?: number;
  autoFocus?: boolean;
}) {
  const id = useId();
  const { label, hint, ...rest } = props;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium">
        {label}
      </label>
      <input id={id} className={inputClass} aria-describedby={hint ? `${id}-hint` : undefined} {...rest} />
      {hint ? (
        <p id={`${id}-hint`} className="text-[12.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const STRENGTH = ["Too weak", "Weak", "Fair", "Good", "Strong"];

export function PasswordField({
  label = "Password",
  name = "password",
  autoComplete = "current-password",
  showStrength = false,
}: {
  label?: string;
  name?: string;
  autoComplete?: string;
  showStrength?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const score = passwordStrength(value);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          maxLength={72}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className={`${inputClass} pr-11`}
          aria-describedby={showStrength ? `${id}-strength` : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:text-ink"
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {showStrength ? (
        <div id={`${id}-strength`} className="flex items-center gap-2" aria-live="polite">
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={clsx(
                  "h-1 flex-1 rounded-full",
                  value && i < score ? (score >= 3 ? "bg-green" : score === 2 ? "bg-amber" : "bg-rose") : "bg-sunken",
                )}
              />
            ))}
          </div>
          <span className="w-16 text-right text-[12px] text-muted">{value ? STRENGTH[score] : ""}</span>
        </div>
      ) : null}
      {showStrength ? (
        <p className="text-[12.5px] text-muted">At least 8 characters, with a letter and a number.</p>
      ) : null}
    </div>
  );
}

export function FormMessage({ error, info }: { error: string | null; info?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-rose-wash px-3 py-2 text-[13.5px] text-rose">
        {error}
      </p>
    );
  }
  if (info) {
    return (
      <p role="status" className="rounded-lg bg-green-wash px-3 py-2 text-[13.5px] text-green-strong">
        {info}
      </p>
    );
  }
  return null;
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="h-11 rounded-lg bg-green text-[15px] font-semibold text-white hover:bg-green-strong disabled:opacity-60 dark:text-paper"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

/**
 * Optional Cloudflare Turnstile CAPTCHA (free). Shown only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set;
 * turn on CAPTCHA protection in Supabase too, so the token is checked on the server.
 */
export function Captcha() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <div className="cf-turnstile" data-sitekey={siteKey} data-theme="auto" />
    </>
  );
}

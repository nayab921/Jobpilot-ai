/** Shared shape of every auth form's state (kept out of the "use server" file, which may only export functions). */
export type FormState = {
  ok: boolean;
  error: string | null;
  info: string | null;
  email?: string;
  step?: "email" | "code";
  /** Shown when a login fails because the e-mail isn't confirmed yet. */
  canResend?: boolean;
};

export const EMPTY: FormState = { ok: false, error: null, info: null };

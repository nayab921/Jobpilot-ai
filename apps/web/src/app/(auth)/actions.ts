"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { emailError, normalizeEmail, passwordError, safeNextPath } from "@/lib/auth-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { EMPTY, type FormState } from "./state";

async function siteOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function captcha(form: FormData): { captchaToken?: string } {
  const token = form.get("cf-turnstile-response");
  return typeof token === "string" && token ? { captchaToken: token } : {};
}

/** Turn Supabase's messages into short, non-revealing ones. */
function friendly(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (m.includes("captcha")) return "Complete the security check and try again.";
  if (m.includes("not authorized") || m.includes("error sending")) {
    return "The app couldn't send the e-mail. Its e-mail service (SMTP) isn't set up yet; see docs/SETUP.md.";
  }
  if (m.includes("weak") || m.includes("pwned") || m.includes("password should")) {
    return "Choose a stronger password: it appears in known data leaks or is too short.";
  }
  return "Something went wrong. Try again in a moment.";
}

export async function signUpAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(form.get("email"));
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const fullName = String(form.get("full_name") ?? "").trim().slice(0, 120);

  const err = emailError(email) ?? passwordError(password, email);
  if (err) return { ...EMPTY, email, error: err };
  if (password !== confirm) return { ...EMPTY, email, error: "The two passwords don't match." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/`,
      data: { full_name: fullName },
      ...captcha(form),
    },
  });
  if (error) return { ...EMPTY, email, error: friendly(error.message) };

  // Same message whether or not the e-mail already had an account, so sign-up can't reveal who is registered.
  return {
    ok: true,
    email,
    error: null,
    info: `Check ${email} for a confirmation link. Open it to activate your account, then sign in.`,
  };
}

export async function signInAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(form.get("email"));
  const password = String(form.get("password") ?? "");
  if (emailError(email) || !password) return { ...EMPTY, email, error: "Enter your e-mail and password." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: captcha(form) });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("not confirmed")) {
      return { ...EMPTY, email, error: "Confirm your e-mail first. Open the link we sent you.", canResend: true };
    }
    if (m.includes("invalid login") || m.includes("invalid credentials")) {
      return { ...EMPTY, email, error: "Wrong e-mail or password." };
    }
    return { ...EMPTY, email, error: friendly(error.message) };
  }
  redirect(safeNextPath(String(form.get("next") ?? "/")));
}

export async function resendConfirmationAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(form.get("email"));
  if (emailError(email)) return { ...EMPTY, error: "Enter your e-mail address first." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/`, ...captcha(form) },
  });
  if (error) return { ...EMPTY, email, error: friendly(error.message) };
  return { ...EMPTY, ok: true, email, info: `If ${email} has an unconfirmed account, a new link is on its way.` };
}

/** Passwordless option: a 6-digit code by e-mail, for existing accounts only. */
export async function codeSignInAction(prev: FormState, form: FormData): Promise<FormState> {
  const supabase = await createSupabaseServerClient();
  if (prev.step !== "code") {
    const email = normalizeEmail(form.get("email"));
    const err = emailError(email);
    if (err) return { ...EMPTY, step: "email", email, error: err };
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, ...captcha(form) },
    });
    if (error && !error.message.toLowerCase().includes("signups not allowed")) {
      return { ...EMPTY, step: "email", email, error: friendly(error.message) };
    }
    return { ...EMPTY, step: "code", email, info: `If ${email} has an account, a 6-digit code is on its way.` };
  }
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) return { ...prev, error: "Enter the code from the e-mail (numbers only).", info: null };
  const { error } = await supabase.auth.verifyOtp({ email: prev.email ?? "", token, type: "email" });
  if (error) return { ...prev, error: "That code is wrong or has expired. Request a new one.", info: null };
  redirect("/");
}

export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = normalizeEmail(form.get("email"));
  const err = emailError(email);
  if (err) return { ...EMPTY, email, error: err };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
    ...captcha(form),
  });
  if (error && friendly(error.message).startsWith("Too many")) return { ...EMPTY, email, error: friendly(error.message) };
  // Always the same answer, so this form can't be used to find out which e-mails have accounts.
  return { ...EMPTY, ok: true, email, info: `If ${email} has an account, a reset link is on its way. It works once.` };
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  if (!data?.claims?.sub) {
    return { ...EMPTY, error: "This reset link has expired. Request a new one from “Forgot password”." };
  }
  const err = passwordError(password, email);
  if (err) return { ...EMPTY, error: err };
  if (password !== confirm) return { ...EMPTY, error: "The two passwords don't match." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("different from the old")) return { ...EMPTY, error: "Choose a password you haven't used here before." };
    return { ...EMPTY, error: friendly(error.message) };
  }
  // End every other session (other devices) after a password change.
  await supabase.auth.signOut({ scope: "others" });
  redirect("/?password=updated");
}

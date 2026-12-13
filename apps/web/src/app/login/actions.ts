"use server";

import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = { step: "email" | "code"; email: string; error: string | null; info: string | null };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Step 1 sends a one-time code; step 2 checks it. Only existing users get a code (no open sign-ups). */
export async function loginAction(prev: LoginState, form: FormData): Promise<LoginState> {
  const supabase = await createSupabaseServerClient();

  if (prev.step === "email") {
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) {
      return { ...prev, email, error: "Enter a valid e-mail address.", info: null };
    }
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) {
      // Same message whether or not the account exists, so the form can't be used to probe e-mails.
      return { ...prev, email, error: "Couldn't send a code to that address. Check it and try again.", info: null };
    }
    return { step: "code", email, error: null, info: `We sent a 6-digit code to ${email}.` };
  }

  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) {
    return { ...prev, error: "Enter the code from the e-mail (numbers only).", info: null };
  }
  const { error } = await supabase.auth.verifyOtp({ email: prev.email, token, type: "email" });
  if (error) {
    return { ...prev, error: "That code is wrong or has expired. Request a new one.", info: null };
  }
  redirect("/");
}

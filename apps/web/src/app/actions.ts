"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isDemoMode } from "@/lib/config";
import { demoProfile, demoStatus } from "@/lib/demo";
import type { Profile } from "@/lib/match";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { FIELDS, LEVELS, STATUSES, type Field, type JobStatus, type Level } from "@/lib/types";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Save, hide or clear a job. Input is validated here; RLS decides whether the user may write at all. */
export async function setJobStatus(jobId: string, status: JobStatus | null): Promise<ActionResult> {
  if (typeof jobId !== "string" || jobId.length > 64 || !/^[0-9a-f-]+$/i.test(jobId)) {
    return { ok: false, error: "That job ID isn't valid." };
  }
  if (status !== null && !(STATUSES as readonly string[]).includes(status)) {
    return { ok: false, error: "That status isn't valid." };
  }

  if (isDemoMode()) {
    if (status) demoStatus.set(jobId, status);
    else demoStatus.delete(jobId);
  } else {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return { ok: false, error: "Your session has ended. Sign in again." };
    // RLS also checks user_id = auth.uid(), so a user can never write another user's row.
    const { error } = status
      ? await supabase
          .from("job_status")
          .upsert(
            { user_id: userId, job_id: jobId, status, updated_at: new Date().toISOString() },
            { onConflict: "user_id,job_id" },
          )
      : await supabase.from("job_status").delete().eq("job_id", jobId).eq("user_id", userId);
    if (error) return { ok: false, error: "Couldn't update the job. Sign in again and retry." };
  }
  revalidatePath("/");
  return { ok: true };
}

export async function signOut(): Promise<void> {
  if (!isDemoMode()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect("/login?notice=signed-out");
}

export type ProfileState = { ok: boolean; error: string | null; savedAt: number | null };

function textOrNull(value: FormDataEntryValue | null, max: number): string | null {
  const text = String(value ?? "").trim();
  return text ? text.slice(0, max) : null;
}

/** Save the signed-in user's profile. Every field is checked and size-limited before it reaches the database. */
export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const skills = [
    ...new Set(
      form
        .getAll("skills")
        .map((s) => String(s).trim())
        .filter((s) => s.length > 0 && s.length <= 40 && /^[\p{L}\p{N} .+#/&-]+$/u.test(s)),
    ),
  ].slice(0, 60);
  const fields = form.getAll("fields").map(String).filter((f): f is Field => (FIELDS as readonly string[]).includes(f));
  const levels = form.getAll("levels").map(String).filter((l): l is Level => (LEVELS as readonly string[]).includes(l));
  if (!levels.length) return { ok: false, error: "Choose at least one experience level.", savedAt: null };

  const profile: Profile = {
    full_name: textOrNull(form.get("full_name"), 120),
    headline: textOrNull(form.get("headline"), 200),
    skills,
    fields: [...new Set(fields)],
    levels: [...new Set(levels)],
    cv_text: textOrNull(form.get("cv_text"), 20000),
  };

  if (isDemoMode()) {
    demoProfile.value = profile;
  } else {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return { ok: false, error: "Your session has ended. Sign in again.", savedAt: null };
    const { error } = await supabase
      .from("profiles")
      .upsert({ user_id: userId, ...profile, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (error) return { ok: false, error: "Couldn't save your profile. Try again.", savedAt: null };
  }
  revalidatePath("/");
  revalidatePath("/profile");
  return { ok: true, error: null, savedAt: Date.now() };
}

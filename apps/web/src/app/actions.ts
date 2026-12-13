"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isDemoMode } from "@/lib/config";
import { demoStatus } from "@/lib/demo";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { STATUSES, type JobStatus } from "@/lib/types";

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
    const { error } = status
      ? await supabase
          .from("job_status")
          .upsert({ job_id: jobId, status, updated_at: new Date().toISOString() }, { onConflict: "job_id" })
      : await supabase.from("job_status").delete().eq("job_id", jobId);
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
  redirect("/login");
}

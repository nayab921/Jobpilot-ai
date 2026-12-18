"use server";

import { revalidatePath } from "next/cache";

import { moveApplication } from "@/app/application-actions";
import { isDemoMode } from "@/lib/config";
import { getApplications } from "@/lib/data";
import { GmailError, accessToken, decryptToken, gmailConfigured, revokeToken, searchMail } from "@/lib/gmail";
import { classifyReply, gmailQuery, mailMatchesCompany, stageAfterReply } from "@/lib/replies";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SyncResult = { ok: true; found: number; moved: number } | { ok: false; error: string; expired?: boolean };

const MAX_APPS = 25;

/** Looks in the user's Gmail for replies from companies they applied to, saves them, and updates stages. */
export async function syncReplies(): Promise<SyncResult> {
  if (isDemoMode() || !gmailConfigured()) return { ok: false, error: "Gmail isn't set up on this site yet." };
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, error: "Your session has ended. Sign in again." };
  const { data: conn } = await supabase.from("gmail_connections").select("refresh_token").maybeSingle();
  if (!conn) return { ok: false, error: "Connect Gmail first." };

  let token: string;
  try {
    token = await accessToken(decryptToken(conn.refresh_token));
  } catch (err) {
    const expired = err instanceof GmailError && err.kind === "expired";
    return { ok: false, expired, error: err instanceof GmailError ? err.message : "Couldn't reach Gmail. Try again." };
  }

  const { apps } = await getApplications();
  const watched = apps
    .filter((a) => (a.status === "applied" || a.status === "interview") && a.applied_at)
    .sort((a, b) => (b.applied_at ?? "").localeCompare(a.applied_at ?? ""))
    .slice(0, MAX_APPS);
  const { data: known } = await supabase.from("job_replies").select("gmail_id");
  const seen = new Set((known ?? []).map((r) => r.gmail_id));

  let found = 0;
  let moved = 0;
  try {
    for (const app of watched) {
      const since = new Date(new Date(app.applied_at as string).getTime() - 86_400_000);
      const mails = (await searchMail(token, gmailQuery(app.job.company, since))).filter(
        (m) => !seen.has(m.id) && mailMatchesCompany(m, app.job.company),
      );
      if (!mails.length) continue;
      const rows = mails.map((m) => ({
        user_id: userId,
        gmail_id: m.id,
        thread_id: m.threadId,
        job_id: app.job.id,
        sender: m.from,
        subject: m.subject || "(no subject)",
        snippet: m.snippet,
        kind: classifyReply(m.subject, m.snippet),
        received_at: m.date,
      }));
      const { error } = await supabase.from("job_replies").upsert(rows, { onConflict: "user_id,gmail_id", ignoreDuplicates: true });
      if (error) continue;
      rows.forEach((r) => seen.add(r.gmail_id));
      found += rows.length;
      const newest = [...rows].sort((a, b) => b.received_at.localeCompare(a.received_at))[0];
      const next = stageAfterReply(app.status, newest.kind);
      if (next && (await moveApplication(app.job.id, next)).ok) moved += 1;
    }
  } catch (err) {
    const expired = err instanceof GmailError && err.kind === "expired";
    return { ok: false, expired, error: err instanceof GmailError ? err.message : "Couldn't read Gmail. Try again." };
  }

  await supabase.from("gmail_connections").update({ last_sync_at: new Date().toISOString() }).eq("user_id", userId);
  revalidatePath("/tracker");
  return { ok: true, found, moved };
}

/** Removes the Gmail connection and asks Google to revoke access. Saved replies stay in the tracker. */
export async function disconnectGmail(): Promise<{ ok: boolean }> {
  if (isDemoMode()) return { ok: false };
  const supabase = await createSupabaseServerClient();
  const { data: conn } = await supabase.from("gmail_connections").select("refresh_token").maybeSingle();
  if (conn && gmailConfigured()) {
    try {
      await revokeToken(decryptToken(conn.refresh_token));
    } catch {
      // The token may already be invalid; removing the row is what matters.
    }
  }
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (userId) await supabase.from("gmail_connections").delete().eq("user_id", userId);
  revalidatePath("/tracker");
  return { ok: true };
}

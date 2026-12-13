export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
/** Supabase's newer "publishable" key, or the older "anon" key. Both are safe in the browser; RLS protects data. */
export const supabasePublicKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Demo mode runs without Supabase: no login, jobs come from a local snapshot file written by the worker
 * (`python -m jobpilot run --dry-run --out data/jobs.snapshot.json`) or from a small fictional sample.
 */
export function isDemoMode(): boolean {
  return process.env.JOBPILOT_DEMO === "1" || !supabaseUrl || !supabasePublicKey;
}

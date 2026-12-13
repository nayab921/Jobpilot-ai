import { NextResponse, type NextRequest } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Handles the magic link in Supabase's default e-mail (the 6-digit code on /login works too). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const supabase = await createSupabaseServerClient();

  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" })).error;

  // Always redirect to a fixed path on this site (never to a URL taken from the query string).
  return NextResponse.redirect(new URL(ok ? "/" : "/login", origin));
}

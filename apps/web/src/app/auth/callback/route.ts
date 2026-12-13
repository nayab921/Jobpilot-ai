import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth-validation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const OTP_TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "magiclink", "email_change"];

/**
 * Every link in Supabase's e-mails lands here: sign-up confirmation, password reset, magic link.
 * Handles both link styles: `?code=` (PKCE, Supabase's default) and `?token_hash=&type=` (custom templates).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  let next = safeNextPath(searchParams.get("next"));

  const supabase = await createSupabaseServerClient();
  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
    if (type === "recovery") next = "/reset-password";
  }

  if (!ok) return NextResponse.redirect(new URL("/login?notice=link-expired", origin));
  // Always a path on this site; never a URL taken from the query string.
  return NextResponse.redirect(new URL(next, origin));
}

import { NextResponse, type NextRequest } from "next/server";

import { GmailError, encryptToken, exchangeCode, gmailAddress } from "@/lib/gmail";
import { siteOrigin } from "@/lib/site";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Google sends the user back here. The code becomes a refresh token, stored encrypted for this user only. */
export async function GET(request: NextRequest) {
  const origin = await siteOrigin();
  const done = (status: string) => {
    const response = NextResponse.redirect(`${origin}/tracker?gmail=${status}`);
    response.cookies.delete({ name: "gmail_oauth_state", path: "/api/gmail" });
    return response;
  };
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const expected = request.cookies.get("gmail_oauth_state")?.value;
  if (params.get("error") || !code) return done("cancelled");
  if (!state || !expected || state !== expected) return done("failed");

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.redirect(`${origin}/login?next=/tracker`);

  try {
    const tokens = await exchangeCode(code, `${origin}/api/gmail/callback`);
    const email = await gmailAddress(tokens.accessToken);
    const { error } = await supabase
      .from("gmail_connections")
      .upsert({ user_id: userId, email, refresh_token: encryptToken(tokens.refreshToken), last_sync_at: null }, { onConflict: "user_id" });
    if (error) return done("failed");
    return done("connected");
  } catch (err) {
    return done(err instanceof GmailError && err.message.includes("permission") ? "no-permission" : "failed");
  }
}

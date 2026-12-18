import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { authUrl, gmailConfigured } from "@/lib/gmail";
import { siteOrigin } from "@/lib/site";

/** Starts "Connect Gmail": a random state in a short-lived cookie guards the callback against forgery. */
export async function GET() {
  const origin = await siteOrigin();
  if (!gmailConfigured()) return NextResponse.redirect(`${origin}/tracker?gmail=not-configured`);
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(authUrl(state, `${origin}/api/gmail/callback`));
  response.cookies.set("gmail_oauth_state", state, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/api/gmail", maxAge: 600 });
  return response;
}

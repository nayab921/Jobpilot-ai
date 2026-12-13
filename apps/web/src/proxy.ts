import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isDemoMode, supabasePublicKey, supabaseUrl } from "@/lib/config";

// Pages anyone can open. Everything else needs a signed-in user.
const PUBLIC_PATHS = ["/login", "/signup", "/forgot-password", "/auth/callback"];
// Pages a signed-in user doesn't need (they go to the dashboard instead).
const GUEST_ONLY = ["/login", "/signup", "/forgot-password"];

/**
 * Runs before every page: refreshes the Supabase session cookie and sends signed-out visitors to /login.
 * Authorisation itself is enforced by Row Level Security in the database, not here.
 */
export async function proxy(request: NextRequest) {
  if (isDemoMode()) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabasePublicKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (path !== "/") url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (signedIn && GUEST_ONLY.some((p) => path === p || path.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|webp|otf)$).*)"],
};

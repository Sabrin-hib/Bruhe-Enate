import { NextResponse, type NextRequest } from "next/server";
import { authOrigin } from "@/lib/integrations/auth-origin";
import { database } from "@/lib/supabase/server";
import { privateLockCookie, privateLockSeconds } from "@/lib/privacy/constants";
import { authCookieOptions } from "@/lib/supabase/cookies";

export async function POST(request: NextRequest) {
  const origin = authOrigin() ?? request.nextUrl.origin;
  if (request.headers.get("origin") !== origin) return new NextResponse(null, { status: 403 });

  try {
    // Avoid expiring cookies on this asynchronous response. A new sign-in may
    // already have replaced the old session by the time the response arrives.
    const db = await database({ writeCookies: false });
    if (db) {
      const { data, error } = await db.rpc("tilla_lock_current_session");
      if (error || data !== true) await db.auth.signOut({ scope: "local" });
    }
  } catch {
    // The browser lock keeps private pages inaccessible while the service is down.
  }

  if (request.nextUrl.searchParams.get("signal") === "1") {
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  const response = NextResponse.redirect(new URL("/calendar", origin), 303);
  response.cookies.set(privateLockCookie, "1", authCookieOptions({ maxAge: privateLockSeconds, httpOnly: false }));
  return response;
}

import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/supabase/server";
import { authOrigin } from "@/lib/integrations/auth-origin";
import { parseRole } from "@/lib/roles";
import { loginPages } from "@/lib/auth-routing";
import { clearBrowserLock } from "@/lib/privacy/session-lock";
import { grantRecovery } from "@/lib/recovery";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const role = parseRole(request.nextUrl.searchParams.get("portal"));
  const origin = authOrigin() ?? request.nextUrl.origin;
  const db = await database();
  if (db && code) {
    const { data, error } = await db.auth.exchangeCodeForSession(code);
    if (!error) {
      if ("redirectType" in data && data.redirectType === "recovery") {
        const { data: claims } = await db.auth.getClaims(data.session.access_token);
        if (await grantRecovery(claims?.claims.session_id)) {
          await clearBrowserLock();
          return NextResponse.redirect(new URL(`/auth/setup?portal=${role}&recovery=1`, origin));
        }
        await db.auth.signOut({ scope: "local" });
      } else {
        await clearBrowserLock();
        const enrollment = role !== "user" && request.nextUrl.searchParams.get("purpose") === "mfa";
        return NextResponse.redirect(new URL(`/auth/${enrollment ? "enroll" : "setup"}?portal=${role}`, origin));
      }
    }
  }
  return NextResponse.redirect(new URL(`${loginPages[role]}?error=1`, origin));
}




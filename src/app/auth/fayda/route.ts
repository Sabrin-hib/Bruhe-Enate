import { NextResponse, type NextRequest } from "next/server";
import { database } from "@/lib/supabase/server";
import { faydaProvider } from "@/lib/integrations/fayda";
import { authOrigin } from "@/lib/integrations/auth-origin";
import { parseRole } from "@/lib/roles";
import { loginPages } from "@/lib/auth-routing";

export async function GET(request: NextRequest) {
  const provider = faydaProvider();
  const origin = authOrigin();
  const role = parseRole(request.nextUrl.searchParams.get("portal"));
  const db = await database();
  if (db && provider && origin) {
    const callback = new URL("/auth/callback", origin);
    callback.searchParams.set("portal", role);
    if (role !== "user" && request.nextUrl.searchParams.get("purpose") === "mfa") callback.searchParams.set("purpose", "mfa");
    const { data, error } = await db.auth.signInWithOAuth({
      provider, options: { redirectTo: callback.toString() },
    });
    if (!error && data.url) return NextResponse.redirect(data.url);
  }
  return NextResponse.redirect(new URL(`${loginPages[role]}?error=1`, origin ?? request.url));
}


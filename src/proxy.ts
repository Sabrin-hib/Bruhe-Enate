import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { privateLockCookie } from "@/lib/privacy/constants";
import { authCookieOptions } from "@/lib/supabase/cookies";
import { supabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const config = supabaseConfig();
  if (!config || request.cookies.get(privateLockCookie)?.value === "1") return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const client = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, authCookieOptions(options));
      },
    },
  });
  await client.auth.getClaims();
  return response;
}

export const config = { matcher: ["/workspace/:path*", "/survivor", "/admin/:path*", "/action-taker/:path*", "/login", "/sign-in", "/auth/setup", "/auth/mfa", "/auth/enroll"] };



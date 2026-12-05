import type { CookieOptions } from "@supabase/ssr";

export function authCookieOptions(options?: CookieOptions): CookieOptions {
  return { ...options, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" };
}

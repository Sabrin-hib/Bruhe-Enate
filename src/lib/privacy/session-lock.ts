import "server-only";
import { cookies } from "next/headers";
import { authCookieOptions } from "@/lib/supabase/cookies";
import { privateLockCookie } from "./constants";

export async function browserIsLocked() {
  return (await cookies()).get(privateLockCookie)?.value === "1";
}

export async function clearBrowserLock() {
  (await cookies()).set(privateLockCookie, "", authCookieOptions({ maxAge: 0 }));
}

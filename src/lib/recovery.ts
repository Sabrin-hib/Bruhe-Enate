import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { authCookieOptions } from "@/lib/supabase/cookies";
import { authOrigin } from "@/lib/integrations/auth-origin";

const name = "tilla-recovery";
const seconds = 600;

export function recoveryEnabled() {
  return Boolean(authOrigin() && (process.env.AUTH_RECOVERY_SECRET?.length ?? 0) >= 32);
}

function signature(sessionId: string, until: number) {
  return createHmac("sha256", process.env.AUTH_RECOVERY_SECRET!).update(`${sessionId}:${until}`).digest("hex");
}

export async function grantRecovery(sessionId: unknown) {
  if (typeof sessionId !== "string" || !recoveryEnabled()) return false;
  const until = Math.floor(Date.now() / 1000) + seconds;
  (await cookies()).set(name, `${until}.${signature(sessionId, until)}`, authCookieOptions({ maxAge: seconds }));
  return true;
}

export async function validRecovery(sessionId: unknown) {
  if (typeof sessionId !== "string" || !recoveryEnabled()) return false;
  const value = (await cookies()).get(name)?.value;
  const match = value?.match(/^(\d{10})\.([0-9a-f]{64})$/);
  if (!match) return false;
  const until = Number(match[1]);
  return until > Date.now() / 1000 &&
    timingSafeEqual(Buffer.from(match[2], "hex"), Buffer.from(signature(sessionId, until), "hex"));
}

export async function clearRecovery() {
  (await cookies()).set(name, "", authCookieOptions({ maxAge: 0 }));
}

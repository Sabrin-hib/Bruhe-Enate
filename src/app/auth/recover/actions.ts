"use server";

import { redirect } from "next/navigation";
import { authOrigin } from "@/lib/integrations/auth-origin";
import { database } from "@/lib/supabase/server";
import { parseRole } from "@/lib/roles";
import { recoveryEnabled } from "@/lib/recovery";

export async function emailRecovery(form: FormData) {
  const role = parseRole(form.get("portal"));
  const email = form.get("email");
  const origin = authOrigin();
  const db = await database();
  if (db && origin && recoveryEnabled() && typeof email === "string" &&
      email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    const callback = new URL("/auth/callback", origin);
    callback.searchParams.set("portal", role);
    await db.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: callback.toString() });
  }
  redirect(`/auth/recover?portal=${role}&sent=1`);
}

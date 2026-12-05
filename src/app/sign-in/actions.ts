"use server";

import { redirect } from "next/navigation";
import { database } from "@/lib/supabase/server";
import { dashboards, loginPages } from "@/lib/auth-routing";
import { parseRole } from "@/lib/roles";
import { clearBrowserLock } from "@/lib/privacy/session-lock";
import { clearRecovery } from "@/lib/recovery";

export async function signIn(form: FormData) {
  const role = parseRole(form.get("portal"));
  const email = form.get("email");
  const password = form.get("password");
  const errorRoute = `${loginPages[role]}?error=1`;
  if (typeof email !== "string" || !email.trim() || email.length > 254 || typeof password !== "string" ||
      !password || new TextEncoder().encode(password).length > 72) redirect(errorRoute);
  const db = await database();
  if (!db) redirect(errorRoute);
  const { error } = await db.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) redirect(errorRoute);
  await clearRecovery();
  await clearBrowserLock();
  redirect(dashboards[role]);
}

export async function signOut() {
  const db = await database();
  const { error } = await db?.auth.signOut({ scope: "local" }) ?? {};
  await clearRecovery();
  if (error) redirect("/access-denied?signOutError=1");
  redirect("/");
}


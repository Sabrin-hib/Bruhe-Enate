"use server";

import { redirect } from "next/navigation";
import { loginPages } from "@/lib/auth-routing";
import { parseRole } from "@/lib/roles";
import { requireIdentity } from "@/lib/session";
import { clearRecovery, validRecovery } from "@/lib/recovery";

export async function setPasscode(form: FormData) {
  const role = parseRole(form.get("portal"));
  const { db, state } = await requireIdentity(role);
  const { data } = await db.auth.getClaims();
  const recovery = await validRecovery(data?.claims.session_id);
  if (state.registered && !recovery) redirect(loginPages[role]);
  const passcode = form.get("passcode");
  const length = typeof passcode === "string" ? new TextEncoder().encode(passcode).length : 0;
  const fallback = `/auth/setup?portal=${role}${recovery ? "&recovery=1" : ""}&error=1`;
  if (typeof passcode !== "string" || passcode.length < 12 || length > 72 ||
      passcode !== form.get("confirm")) redirect(fallback);
  const { error } = await db.auth.updateUser({ password: passcode });
  if (error) redirect(fallback);
  await clearRecovery();
  const { error: signOutError } = await db.auth.signOut({ scope: "global" });
  if (signOutError) redirect("/access-denied?signOutError=1");
  redirect(`${loginPages[role]}?ready=1`);
}

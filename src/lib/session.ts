import "server-only";
import { redirect } from "next/navigation";
import { database } from "@/lib/supabase/server";
import { browserIsLocked } from "@/lib/privacy/session-lock";
import { loginPages } from "@/lib/auth-routing";
import type { Role } from "@/lib/roles";

type AccessState = {
  active: boolean;
  verified: boolean;
  registered: boolean;
  passcode_session: boolean;
  administrator: boolean;
  action_taker: boolean;
  strong: boolean;
  authenticator_bound: boolean;
  membership_pending: boolean;
};

export async function requireIdentity(role: Role) {
  if (await browserIsLocked()) redirect(loginPages[role]);
  const db = await database();
  if (!db) redirect(loginPages[role]);
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) redirect(loginPages[role]);
  const { data, error: stateError } = await db.rpc("tilla_access_state").maybeSingle<AccessState>();
  if (stateError || !data) redirect("/access-denied");
  if (!data.active) redirect(`${loginPages[role]}?expired=1`);
  if (!data.verified) redirect("/access-denied?identity=1");
  return { db, user, state: data };
}

export async function requirePasscode(role: Role) {
  const session = await requireIdentity(role);
  if (!session.state.registered) redirect(`/auth/setup?portal=${role}`);
  if (!session.state.passcode_session) redirect(loginPages[role]);
  return session;
}

export async function requireWorkspace(role: Role) {
  const session = await requirePasscode(role);
  const { state, db } = session;
  if (role === "administrator" && !state.administrator) redirect("/access-denied");
  if (role === "action-taker" && !state.action_taker) {
    if (state.administrator) redirect("/access-denied");
    redirect("/action-taker/access");
  }
  if (role !== "user" && !state.strong) redirect(`/auth/mfa?portal=${role}`);
  const { data, error } = await db.rpc("tilla_can_access", { p_role: role });
  if (error || data !== true) redirect("/access-denied");
  return session;
}



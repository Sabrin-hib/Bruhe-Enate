import "server-only";
import { redirect } from "next/navigation";
import { parseRole } from "@/lib/roles";
import { requireIdentity, requirePasscode } from "@/lib/session";
import type { Role } from "@/lib/roles";

export function staffRole(portal: unknown) {
  const role = parseRole(portal);
  if (role === "user") redirect("/access-denied");
  return role;
}

export async function requireStaffMfa(role: Exclude<Role, "user">, enrollment = false) {
  const context = enrollment ? await requireIdentity(role) : await requirePasscode(role);
  if ((role === "administrator" && !context.state.administrator) ||
      (role === "action-taker" && !context.state.action_taker)) redirect("/access-denied");
  if (!context.state.registered) redirect(`/auth/setup?portal=${role}`);
  if (enrollment) {
    const { data } = await context.db.auth.getClaims();
    const amr = data?.claims.amr;
    const freshOAuth = Array.isArray(amr) && amr.some(entry => typeof entry === "object" && entry.method === "oauth" &&
      typeof entry.timestamp === "number" && entry.timestamp > Date.now() / 1000 - 600);
    const sandbox = process.env.FAYDA_SANDBOX_ENABLED === "true" && !process.env.FAYDA_SUPABASE_PROVIDER &&
      context.user.email?.endsWith("@example.test") && context.user.app_metadata.tilla_fictional_identity === true &&
      context.state.passcode_session;
    if (!freshOAuth && !sandbox) redirect(`/auth/mfa?portal=${role}&error=1`);
  }
  return context;
}


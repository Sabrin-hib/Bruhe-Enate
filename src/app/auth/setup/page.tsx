import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { parseRole } from "@/lib/roles";
import { loginPages } from "@/lib/auth-routing";
import { requireIdentity } from "@/lib/session";
import { validRecovery } from "@/lib/recovery";
import { setPasscode } from "./actions";

export default async function Setup({ searchParams }: { searchParams: Promise<{ portal?: string; error?: string }> }) {
  const { portal, error } = await searchParams;
  const role = parseRole(portal);
  const { db, state } = await requireIdentity(role);
  const { data } = await db.auth.getClaims();
  const recovery = await validRecovery(data?.claims.session_id);
  if (state.registered && !recovery) redirect(loginPages[role]);
  return <section className="shell content" lang="en">
    <h1>{recovery ? "Set a new passcode" : "Create your passcode"}</h1>
    <p id="passcode-help">Use at least 12 characters. Spaces are allowed. The maximum is 72 UTF-8 bytes.</p>
    {error && <p role="alert">The passcode could not be saved. Check that both entries match and meet the requirements.</p>}
    <form action={setPasscode} className="panel">
      <input type="hidden" name="portal" value={role} />
      <label htmlFor="new-passcode">New passcode</label>
      <input id="new-passcode" name="passcode" type="password" autoComplete="new-password" minLength={12} maxLength={72} required aria-describedby="passcode-help" />
      <label htmlFor="confirm-passcode">Confirm passcode</label>
      <input id="confirm-passcode" name="confirm" type="password" autoComplete="new-password" minLength={12} maxLength={72} required />
      <Button type="submit">Save passcode</Button>
    </form>
  </section>;
}

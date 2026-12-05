import { Button } from "@/components/ui/button";
import { verifyFactor } from "@/app/auth/mfa/actions";
import type { Role } from "@/lib/roles";

export function MfaCode({ role, factors, enrollment }: {
  role: Exclude<Role, "user">;
  factors: { id: string; friendly_name?: string }[];
  enrollment?: boolean;
}) {
  return <form action={verifyFactor} className="panel">
    <input type="hidden" name="portal" value={role} />
    {enrollment && <input type="hidden" name="enrollment" value="1" />}
    {factors.length === 1 ? <input type="hidden" name="factor" value={factors[0].id} /> : <>
      <label htmlFor="authenticator">Authenticator</label>
      <select id="authenticator" name="factor" required>
        {factors.map(factor => <option key={factor.id} value={factor.id}>{factor.friendly_name ?? "Authenticator"}</option>)}
      </select>
    </>}
    <label htmlFor="authenticator-code">Authenticator code</label>
    <input id="authenticator-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6}
      name="code" autoComplete="one-time-code" required />
    <Button type="submit">Verify code</Button>
  </form>;
}

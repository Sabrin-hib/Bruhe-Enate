import Link from "next/link";
import { redirect } from "next/navigation";
import { MfaCode } from "@/components/mfa-code";
import { dashboards, loginPages } from "@/lib/auth-routing";
import { faydaProvider } from "@/lib/integrations/fayda";
import { requireStaffMfa, staffRole } from "@/lib/staff-session";

export default async function Mfa({ searchParams }: { searchParams: Promise<{ portal?: string; error?: string }> }) {
  const { portal, error } = await searchParams;
  const role = staffRole(portal);
  const { db, state } = await requireStaffMfa(role);
  if (state.strong) redirect(dashboards[role]);
  const { data, error: factorError } = await db.auth.mfa.listFactors();
  const factors = data?.totp ?? [];
  return <section className="shell content" lang="en">
    <h1>Verify your authenticator</h1>
    {error && <p role="alert">Verification could not be completed. Check your code or verify your identity again.</p>}
    {factorError ? <p>Authenticators are currently unavailable.</p> : factors.length && state.authenticator_bound ?
      <MfaCode role={role} factors={factors} /> : faydaProvider() ?
        <Link prefetch={false} href={`/auth/fayda?portal=${role}&purpose=mfa`}>Verify your identity with Fayda to enroll an authenticator</Link> :
        process.env.FAYDA_SANDBOX_ENABLED === "true" ?
          <Link href={`/auth/enroll?portal=${role}`}>Enroll a sandbox authenticator</Link> : <p>Authenticator enrollment is unavailable.</p>}
    <Link href={loginPages[role]}>Back to sign in</Link>
  </section>;
}


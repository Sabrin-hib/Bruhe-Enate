import Link from "next/link";
import { MfaCode } from "@/components/mfa-code";
import { EnrollAuthenticator } from "@/components/enroll-authenticator";
import { loginPages } from "@/lib/auth-routing";
import { requireStaffMfa, staffRole } from "@/lib/staff-session";

export default async function Enroll({ searchParams }: { searchParams: Promise<{ portal?: string; error?: string }> }) {
  const { portal, error } = await searchParams;
  const role = staffRole(portal);
  const { db } = await requireStaffMfa(role, true);
  const { data, error: factorError } = await db.auth.mfa.listFactors();
  return <section className="shell content" lang="en">
    <h1>Set up an authenticator</h1>
    {error && <p role="alert">The code could not be verified. Create a fresh key and try again.</p>}
    {factorError ? <p>Authenticators are currently unavailable.</p> : data?.totp.length ?
      <MfaCode role={role} factors={data.totp} enrollment /> : <EnrollAuthenticator role={role} />}
    <Link href={loginPages[role]}>Back to sign in</Link>
  </section>;
}


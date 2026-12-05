import Link from "next/link";
import { Button } from "@/components/ui/button";
import { parseRole } from "@/lib/roles";
import { loginPages } from "@/lib/auth-routing";
import { recoveryEnabled } from "@/lib/recovery";
import { emailRecovery } from "./actions";

export default async function Recover({ searchParams }: { searchParams: Promise<{ portal?: string; sent?: string }> }) {
  const { portal, sent } = await searchParams;
  const role = parseRole(portal);
  return <section className="shell content" lang="en"><h1>Recover account</h1>
    {sent ? <p role="status">If this address can recover an account, you will receive a link. Open it in this browser.</p> :
      recoveryEnabled() ? <form action={emailRecovery} className="panel">
        <input type="hidden" name="portal" value={role} />
        <label htmlFor="recovery-email">Verified email</label>
        <input id="recovery-email" name="email" type="email" autoComplete="email" maxLength={254} required />
        <Button type="submit">Send recovery link</Button>
      </form> : <p>Account recovery is currently unavailable.</p>}
    <Link href={loginPages[role]}>Back to sign in</Link>
  </section>;
}

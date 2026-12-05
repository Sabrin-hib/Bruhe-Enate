import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LocalizedForm } from "@/components/localized-form";
import type { Role } from "@/lib/roles";
import { getLanguage } from "@/lib/i18n/server";
import { supabaseConfig } from "@/lib/supabase/config";
import { faydaProvider } from "@/lib/integrations/fayda";
import { authOrigin } from "@/lib/integrations/auth-origin";
import { recoveryEnabled } from "@/lib/recovery";
import { signIn } from "@/app/sign-in/actions";

export async function SignInForm({ role, error, ready, expired, sandbox }: { role: Role; error?: string; ready?: string; expired?: string; sandbox?: boolean }) {
  const { t } = await getLanguage();
  const enabled = Boolean(supabaseConfig());
  return <section className="shell content">
    <Link href="/#access">← {t.home}</Link>
    <h1>{t[role]} · {t.signin}</h1>
    <div className="panel">
      {sandbox && <p lang="en"><strong>Fictional identity sandbox.</strong> Use an account provisioned for testing. This flow does not contact Fayda.</p>}
      {expired && <p role="status">{t.sessionExpired}</p>}
      {ready && <p role="status">{t.signInAgain}</p>}
      {error && <p role="alert">{t.signinError}</p>}
      {enabled ? <LocalizedForm action={signIn} requiredMessage={t.required} emailMessage={t.emailError}>
        <input type="hidden" name="portal" value={role} />

        <label htmlFor="email">{t.email}</label><input id="email" type="email" name="email" autoComplete="username" required maxLength={254} />
        <label htmlFor="password">{t.passcode}</label><input id="password" type="password" name="password" autoComplete="current-password" required maxLength={1024} />
        <Button type="submit">{t.signin}</Button>
      </LocalizedForm> : <p>{t.unavailable}</p>}
      {enabled && !sandbox && authOrigin() && faydaProvider() && <Link href={`/auth/fayda?portal=${role}`} prefetch={false}>{t.fayda}</Link>}
      {enabled && !sandbox && !faydaProvider() && process.env.FAYDA_SANDBOX_ENABLED === "true" && <Link href={`/auth/sandbox?portal=${role}`}>{t.sandboxIdentity}</Link>}
      {enabled && recoveryEnabled() && <Link href={`/auth/recover?portal=${role}`}>{t.recoverAccount}</Link>}
    </div>
    <Link href="/resources">{t.resources}</Link>
  </section>;
}




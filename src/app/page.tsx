import Link from "next/link";
import { ArrowRight, Flower2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocalizedForm } from "@/components/localized-form";
import { getLanguage } from "@/lib/i18n/server";
import { portalRoutes } from "@/lib/portal-routes";
import { continueToPortal } from "./actions";

export default async function Home({ searchParams }: { searchParams: Promise<{ roleError?: string }> }) {
  const [{ t }, { roleError }] = await Promise.all([getLanguage(), searchParams]);
  return <section className="hero wellness-home"><div className="shell wellness-grid">
    <div className="hero-copy">
      <span className="wellness-emblem" aria-hidden="true"><Flower2 size={30} strokeWidth={1.5} /></span>
      <p className="eyebrow">{t.wellness}</p>
      <h1>{t.welcome}</h1>
      <p className="hero-description">{t.intro}</p>
      <Link className="wellness-link" href="/resources">{t.resources}<ArrowRight size={17} aria-hidden /></Link>
    </div>
    <section className="panel portal-panel" id="access" aria-labelledby="access-title">
      <h2 id="access-title">{t.start}</h2>
      <LocalizedForm action={continueToPortal} requiredMessage={t.roleError}>
        <label htmlFor="role">{t.role}</label>
        <select name="role" id="role" required defaultValue="" aria-invalid={roleError ? true : undefined}
          aria-describedby={roleError ? "role-error" : undefined}>
          <option value="" disabled>{t.choose}</option>
          {(Object.keys(portalRoutes) as (keyof typeof portalRoutes)[]).map(role => <option key={role} value={role}>{t[role]}</option>)}
        </select>
        {roleError && <p id="role-error" role="alert">{t.roleError}</p>}
        <Button type="submit">{t.continue}<ArrowRight size={17} aria-hidden /></Button>
      </LocalizedForm>
    </section>
  </div></section>;
}

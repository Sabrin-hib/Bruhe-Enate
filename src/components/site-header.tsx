import Link from "next/link";
import { Flower2, Globe2 } from "lucide-react";
import { AccessibilityPanel } from "./accessibility/accessibility-panel";
import { QuickExitButton } from "./privacy/quick-exit-button";
import { setLanguage } from "@/lib/i18n/actions";
import { languages, type Locale, type Messages } from "@/lib/i18n/dictionaries";

export function SiteHeader({ locale, t }: { locale: Locale; t: Messages }) {
  return <header className="site-header">
    <div className="shell header-inner">
      <Link className="brand" href="/" aria-label={`Tilla · ${t.home}`}>
        <span className="brand-icon"><Flower2 size={23} aria-hidden /></span>
        <span>Tilla <small>{t.wellness}</small></span>
      </Link>
      <nav aria-label={t.nav}><Link href="/">{t.home}</Link><Link href="/resources">{t.resources}</Link></nav>
      <div className="header-controls">
        <form action={setLanguage} className="language-form">
          <label htmlFor="language" className="sr-only">{t.language}</label>
          <Globe2 aria-hidden size={17} />
          <select id="language" name="language" defaultValue={locale} key={locale}>
            {Object.entries(languages).map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
          </select>
          <button type="submit" aria-label={`${t.apply} · ${t.language}`}>{t.apply}</button>
        </form>
        <AccessibilityPanel />
        <QuickExitButton label={t.exit} />
      </div>
    </div>
  </header>;
}


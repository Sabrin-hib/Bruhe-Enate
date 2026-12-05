import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";

export default async function AccessDenied({ searchParams }: { searchParams: Promise<{ signOutError?: string; identity?: string }> }) {
  const [{ locale, t }, { signOutError, identity }] = await Promise.all([getLanguage(), searchParams]);
  const { lang, copy } = safetyCopy(locale);
  return <section className="shell content"><h1>{t.denied}</h1>
    {lang !== locale && <p>{t.reviewNotice}</p>}
    <p lang={lang}>{signOutError ? copy.signOutError : identity ? "A verified identity is required. Start through the approved identity provider from your sign-in page." : copy.staffOnly}</p>
    <Link href="/#access">{t.home}</Link>
  </section>;
}


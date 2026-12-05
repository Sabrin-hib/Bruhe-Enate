import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";

export default async function Donation() {
  const { locale, t } = await getLanguage();
  const { lang, copy } = safetyCopy(locale);
  return <section className="shell content">
    <Link href="/#access">← {t.home}</Link>
    <h1>{t.donation}</h1>
    <p lang={lang}>{copy.funding}</p>
    <section className="panel"><p>{t.giving}</p><Link href="/resources">{t.resources}</Link></section>
  </section>;
}

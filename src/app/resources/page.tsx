import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";

export default async function Resources() {
  const { locale, t } = await getLanguage();
  const { lang, copy } = safetyCopy(locale);
  return <section className="shell content">
    <h1>{t.resources}</h1>
    {lang !== locale && <p>{t.reviewNotice}</p>}
    <section className="panel">
      <p id="urgent" lang={lang}>{copy.emergency}</p>
      <a href="https://ethiopia.unfpa.org/" rel="noreferrer" lang="en">UNFPA Ethiopia</a>
      <Link href="/map">{t.map}</Link>
    </section>
    <section className="panel">
      <p lang={lang}>{copy.prevention}</p>
      <a href="https://www.unwomen.org/en/what-we-do/ending-violence-against-women" rel="noreferrer" lang="en">UN Women</a>
    </section>
    <section className="panel" id="privacy"><h2>{t.privacy}</h2>
      <p lang={lang}>{copy.quickExit}</p>
      <p lang={lang}>{copy.reportPrivacy}</p>
    </section>
  </section>;
}


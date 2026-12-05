import Link from "next/link";
import { EthiopiaMap } from "@/components/ethiopia-map";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";

export default async function MapPage() {
  const { locale, t } = await getLanguage();
  const { lang, copy } = safetyCopy(locale);
  return <section className="shell content"><Link href="/resources">← {t.resources}</Link>
    <h1>{t.map}</h1>
    {lang !== locale && <p>{t.reviewNotice}</p>}
    <p lang={lang}>{copy.mapPrivacy}</p>
    <EthiopiaMap labels={{ map: t.map, loadMap: t.loadMap, mapError: t.mapError, zoomIn: t.zoomIn, zoomOut: t.zoomOut }} />
  </section>;
}

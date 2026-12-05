import Link from "next/link";
import { getLanguage } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getLanguage();
  return <section className="shell content"><h1>{t.notFound}</h1><Link href="/">{t.home}</Link></section>;
}

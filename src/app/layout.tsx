import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getLanguage } from "@/lib/i18n/server";
import "@fontsource/noto-sans-ethiopic/400.css";
import "@fontsource/noto-sans-ethiopic/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Tilla", template: "%s | Tilla" },
  description: "A women's wellness and resources portal.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { locale, t } = await getLanguage();
  return <html lang={locale}><body>
    <a className="skip-link" href="#main">{t.skip}</a>
    <SiteHeader locale={locale} t={t} />
    <main id="main" tabIndex={-1}>{children}</main>
    <footer className="site-footer"><div className="shell footer-inner"><span>Tilla</span><Link href="/resources#privacy">{t.privacy}</Link></div></footer>
  </body></html>;
}


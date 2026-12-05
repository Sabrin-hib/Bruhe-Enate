import "server-only";
import { cookies } from "next/headers";
import { dictionaries, isLocale } from "./dictionaries";

export const languageCookie = "tilla-language";

export async function getLanguage() {
  const value = (await cookies()).get(languageCookie)?.value;
  const locale = isLocale(value) ? value : "en";
  return { locale, t: dictionaries[locale] };
}

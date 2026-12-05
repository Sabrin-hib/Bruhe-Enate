"use server";

import { cookies } from "next/headers";
import { isLocale } from "./dictionaries";
import { languageCookie } from "./server";

export async function setLanguage(form: FormData) {
  const locale = form.get("language");
  if (!isLocale(locale)) return;
  (await cookies()).set(languageCookie, locale, {
    path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", httpOnly: true,
  });
}

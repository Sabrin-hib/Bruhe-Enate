import "server-only";
import { createServerClient } from "@supabase/ssr";
import { authCookieOptions } from "./cookies";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function database({ writeCookies = true } = {}) {
  const config = supabaseConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        if (!writeCookies) return;
        try {
          for (const { name, value, options } of values) store.set(name, value, authCookieOptions(options));
        } catch {
          // Server Components rely on the session refresh proxy for cookie writes.
        }
      },
    },
  });
}



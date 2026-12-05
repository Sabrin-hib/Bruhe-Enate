import "server-only";

export function authOrigin() {
  try {
    const url = new URL(process.env.APP_ORIGIN ?? "");
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
      ? url.origin : null;
  } catch {
    return null;
  }
}

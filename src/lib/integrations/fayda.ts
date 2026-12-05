import "server-only";

export function faydaProvider(): `custom:${string}` | null {
  const name = process.env.FAYDA_SUPABASE_PROVIDER;
  return name && /^custom:[a-z0-9][a-z0-9_-]*$/.test(name) ? name as `custom:${string}` : null;
}

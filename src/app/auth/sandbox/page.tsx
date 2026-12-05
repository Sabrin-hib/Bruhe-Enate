import { notFound } from "next/navigation";
import { SignInForm } from "@/components/sign-in-form";
import { parseRole } from "@/lib/roles";

export default async function SandboxSignIn({ searchParams }: { searchParams: Promise<{ portal?: string; error?: string }> }) {
  if (process.env.FAYDA_SANDBOX_ENABLED !== "true" || process.env.FAYDA_SUPABASE_PROVIDER) notFound();
  const { portal, error } = await searchParams;
  return <SignInForm role={parseRole(portal)} error={error} sandbox />;
}

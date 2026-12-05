import { SignInForm } from "@/components/sign-in-form";
import { parseRole } from "@/lib/roles";

export default async function SignIn({ searchParams }: { searchParams: Promise<{ portal?: string; error?: string; expired?: string; ready?: string }> }) {
  const { portal, error, expired, ready } = await searchParams;
  return <SignInForm role={parseRole(portal)} error={error} expired={expired} ready={ready} />;
}


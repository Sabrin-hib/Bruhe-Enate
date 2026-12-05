import { SignInForm } from "@/components/sign-in-form";

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string; expired?: string; ready?: string }> }) {
  const { error, expired, ready } = await searchParams;
  return <SignInForm role="administrator" error={error} expired={expired} ready={ready} />;
}




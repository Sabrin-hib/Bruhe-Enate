import { SignInForm } from "@/components/sign-in-form";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; expired?: string; ready?: string }> }) {
  const { error, expired, ready } = await searchParams;
  return <SignInForm role="user" error={error} expired={expired} ready={ready} />;
}



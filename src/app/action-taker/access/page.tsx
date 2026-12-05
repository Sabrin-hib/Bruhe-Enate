import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requirePasscode } from "@/lib/session";
import { signOut } from "@/app/sign-in/actions";
import { requestMembership } from "./actions";

export default async function Access({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { state, user } = await requirePasscode("action-taker");
  if (state.administrator) redirect("/access-denied");
  if (state.action_taker) redirect("/action-taker/dashboard");
  const { error } = await searchParams;
  return <section className="shell content" lang="en">
    <h1>Action Taker approval</h1>
    <p className="break-all">Your account ID is {user.id}. Share it only with the administrator reviewing your request.</p>
    {state.membership_pending ? <p role="status">Your organization is awaiting verification and administrator approval.</p> :
      <form action={requestMembership} className="panel">
        <p>Give your organization name. An administrator must verify membership before approving access. Leave identity document numbers out of this form.</p>
        {error && <p role="alert">The request could not be saved. Check the organization name and try again.</p>}
        <label htmlFor="organization">Organization name</label>
        <input id="organization" name="organization" maxLength={120} minLength={2} required />
        <Button type="submit">Request approval</Button>
      </form>}
    <form action={signOut}><Button variant="outline" type="submit">Sign out</Button></form>
    <Link href="/help">Public Help</Link>
  </section>;
}


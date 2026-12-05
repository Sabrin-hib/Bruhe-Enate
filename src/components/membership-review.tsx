import { Button } from "@/components/ui/button";
import { approveMembership } from "@/app/action-taker/access/actions";

export type Membership = { user_id: string; organization: string; requested_at: string };

export function MembershipReview({ rows, error, feedback }: {
  rows: Membership[];
  error: boolean;
  feedback?: string;
}) {
  return <section className="panel" id="membership-review" lang="en">
    <h2>Organization membership review</h2>
    <p>Use your organization roster or an authorized representative to confirm membership independently before granting access. Match the applicant using the account ID shown below.</p>
    {feedback === "approved" && <p role="status">Action Taker access approved.</p>}
    {(error || feedback === "error") && <p role="alert">The membership operation could not be confirmed.</p>}
    {!error && !rows.length && <p>No memberships are awaiting review.</p>}
    <ul className="emergency-queue-list">{rows.map(row => <li key={row.user_id}>
      <strong className="break-words">{row.organization}</strong>
      <p className="break-all">Account ID {row.user_id}</p>
      <form action={approveMembership}>
        <input type="hidden" name="applicant" value={row.user_id} />
        <label className="cycle-inline-actions"><input className="auth-check" type="checkbox" name="verified" value="yes" required /> I verified this applicant’s organization membership</label>
        <Button type="submit">Approve Action Taker</Button>
      </form>
    </li>)}</ul>
  </section>;
}

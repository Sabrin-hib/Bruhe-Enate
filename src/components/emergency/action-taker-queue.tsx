import { Button } from "@/components/ui/button";
import { advanceSandbox } from "@/app/workspace/[role]/emergency-actions";
import { demoAreas, emergencyStatuses, emergencyTime, type EmergencyQueueItem } from "@/lib/emergency";

const actions = {
  pending: [],
  submitted: [{ next: "delivered", label: "Accept sandbox request" }],
  delivered: [{ next: "acknowledged", label: "Acknowledge" }, { next: "failed", label: "Mark failed" }],
  acknowledged: [{ next: "in-progress", label: "Mark assistance in progress" }, { next: "failed", label: "Mark failed" }],
  "in-progress": [{ next: "failed", label: "Mark failed" }],
  failed: [],
};

export function ActionTakerQueue({ rows, error, feedback }: {
  rows: EmergencyQueueItem[];
  error: boolean;
  feedback?: string;
}) {
  return <section className="panel emergency-sandbox" id="emergency-queue" lang="en">
    <h2>Emergency sandbox queue</h2>
    <p>Simulation only. Accepting a request confirms delivery inside Tilla and assigns it to you. No entry represents a dispatch or a police acknowledgment.</p>
    <a href="/action-taker/dashboard#emergency-queue">Refresh sandbox queue</a>
    {feedback === "updated" && <p role="status">Sandbox status updated.</p>}
    {(error || feedback === "error") && <p role="alert">The sandbox operation could not be confirmed. Refresh the queue and try again.</p>}
    {!error && !rows.length && <p>No sandbox requests are available.</p>}
    <ul className="emergency-queue-list">{rows.map(row => <li key={row.id}>
      <strong>{demoAreas[row.demo_area]} · {emergencyStatuses[row.status]}</strong>
      <p className="break-all">Request ID {row.id}</p>
      <p>Created {emergencyTime(row.created_at)} · Updated {emergencyTime(row.updated_at)} (Ethiopia time)</p>
      {actions[row.status].length > 0 && <form action={advanceSandbox} className="cycle-inline-actions">
        <input type="hidden" name="id" value={row.id} />
        {actions[row.status].map(({ next, label }) => <Button key={next} name="next" value={next} type="submit"
          variant={next === "failed" ? "outline" : "primary"}>{label}</Button>)}
      </form>}
    </li>)}</ul>
  </section>;
}


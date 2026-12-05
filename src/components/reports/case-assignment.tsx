"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { assignSurvivorCase } from "@/app/workspace/[role]/report-actions";

type QueueCase = { id: string; case_reference: string; authorized_services: string[]; submitted_at: string | null };
type Staff = { user_id: string; organization: string };

export function CaseAssignment({ cases, staff }: { cases: QueueCase[]; staff: Staff[] }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  async function assign(formData: FormData) {
    const caseId = String(formData.get("caseId") ?? "");
    const userId = String(formData.get("actionTaker") ?? "");
    start(async () => {
      const result = await assignSurvivorCase(caseId, userId);
      setMessage(result.ok ? `Case ${result.reference} assigned to an approved action taker.` : result.message);
    });
  }
  return <section className="panel report-assignment"><h2>Confidential report assignment</h2><p>Only case references and selected service types are shown here. Full case details remain hidden until an approved action taker is assigned.</p>
    {message && <p role="status">{message}</p>}
    {!cases.length ? <p>No submitted, unassigned cases are waiting.</p> : !staff.length ? <p>No approved action takers are available for assignment.</p> : <ul>{cases.map(item => <li key={item.id}><div><strong>{item.case_reference}</strong><small>{item.authorized_services.join(", ")} · {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : "Submitted"}</small></div><form action={assign}><input type="hidden" name="caseId" value={item.id} /><label>Approved action taker<select name="actionTaker" required defaultValue=""><option value="" disabled>Choose recipient</option>{staff.map(member => <option key={member.user_id} value={member.user_id}>{member.organization} · {member.user_id.slice(0,8)}</option>)}</select></label><Button type="submit" disabled={pending}>{pending ? "Assigning…" : "Assign case"}</Button></form></li>)}</ul>}
  </section>;
}

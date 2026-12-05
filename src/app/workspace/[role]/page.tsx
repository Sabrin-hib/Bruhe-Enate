import Link from "next/link";
import { MembershipReview } from "@/components/membership-review";
import { Siren } from "lucide-react";
import { ActionTakerQueue } from "@/components/emergency/action-taker-queue";
import { isEmergencyQueueItem } from "@/lib/emergency";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { WorkshopDraft } from "@/components/workshop-draft";
import { LocalizedForm } from "@/components/localized-form";
import { roles, type Role } from "@/lib/roles";
import { requireWorkspace } from "@/lib/session";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";
import { signOut } from "@/app/sign-in/actions";
import { submitReport } from "./actions";
import { CaseAssignment } from "@/components/reports/case-assignment";

const feedback = ["invalid", "failed", "received"] as const;
const reportStatuses = ["submitted", "in-review", "closed"] as const;

export default async function Workspace({ params, searchParams }: {
  params: Promise<{ role: string }>;
  searchParams: Promise<{ status?: string; sandbox?: string; review?: string }>;
}) {
  const { role: requested } = await params;
  if (!Object.hasOwn(roles, requested)) notFound();
  const role = requested as Role;
  const { db, user } = await requireWorkspace(role);
  const [{ locale, t }, { status, sandbox, review }] = await Promise.all([getLanguage(), searchParams]);
  const { lang, copy } = safetyCopy(locale);
  const message = feedback.find(value => value === status);
  const reports = role === "user"
    ? await db.from("reports").select("id, status").eq("reporter_id", user.id)
      .order("created_at", { ascending: false }).limit(25)
    : role === "action-taker"
      ? await db.from("reports").select("id, status, description").eq("assigned_to", user.id)
        .order("created_at", { ascending: false }).limit(25)
      : null;
  const emergencyQueue = role === "action-taker" && process.env.EMERGENCY_SANDBOX_ENABLED === "true"
    ? await db.rpc("list_sandbox_emergencies") : null;
  const memberships = role === "administrator" ? await db.rpc("list_tilla_memberships") : null;
  const caseQueues = role === "administrator" ? await Promise.all([db.rpc("list_tilla_unassigned_cases"), db.rpc("list_tilla_approved_action_takers")]) : null;
  const assignedCases = role === "action-taker" ? await db.from("survivor_cases").select("id,case_reference,violence_type,incident_date,description,safety_situation,region,zone,woreda,city,latitude,longitude,location_consent,state,submitted_at").eq("assigned_to", user.id).eq("state", "submitted").order("submitted_at", { ascending: true }).limit(50) : null;
  const assignedEvidence = assignedCases?.data?.length ? await db.from("survivor_case_evidence").select("id,case_id,original_name").in("case_id", assignedCases.data.map(item => item.id)) : null;
  return <section className="shell content">
    <h1>{t[role]} · {t.workspace}</h1>
    {role === "user" && <div><Button asChild className="cycle-help"><a href="/help" lang="en"><Siren size={18} aria-hidden /> Help</a></Button></div>}
    {role === "user" && <section className="panel"><h2>Confidential reporting</h2><p>Use the secure multi-step form to share an incident, choose authorized recipient services, and manage private drafts.</p><Button asChild><Link href="/survivor/report">Open confidential report form</Link></Button></section>}
    <form action={signOut}><Button variant="outline" type="submit">{t.signout}</Button></form>
    {role === "user" && <section className="panel">
      <h2>{t.report}</h2>
      {lang !== locale && <p>{t.reviewNotice}</p>}
      <p id="report-help" lang={lang}>{copy.reportHelp}</p>
      {message && <p role="status">{t[message]}</p>}
      <LocalizedForm action={submitReport} requiredMessage={t.required}>
        <label htmlFor="description">{t.reportDescription}</label>
        <textarea id="description" name="description" rows={5} required maxLength={4000} aria-describedby="report-help" />
        <Button type="submit">{t.submit}</Button>
      </LocalizedForm>
    </section>}
    {emergencyQueue && <ActionTakerQueue rows={Array.isArray(emergencyQueue.data) ? emergencyQueue.data.filter(isEmergencyQueueItem) : []} error={Boolean(emergencyQueue.error)} feedback={sandbox} />}
    {caseQueues && <CaseAssignment cases={Array.isArray(caseQueues[0].data) ? caseQueues[0].data : []} staff={Array.isArray(caseQueues[1].data) ? caseQueues[1].data : []} />}
    {assignedCases && <section className="panel report-assignment"><h2>Assigned confidential reports</h2>{assignedCases.error ? <p role="alert">Assigned reports could not be loaded.</p> : !assignedCases.data?.length ? <p>No confidential reports have been assigned to this account.</p> : <ul>{assignedCases.data.map(item => <li key={item.id}><div><strong>{item.case_reference}</strong><small>{item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : "Submitted"} · {item.violence_type ?? "Type not specified"}</small><p>{item.description ?? "No description provided."}</p><p>Safety: {item.safety_situation ?? "Not specified"}</p>{(item.region || item.zone || item.woreda || item.city) && <p>Location: {[item.region,item.zone,item.woreda,item.city].filter(Boolean).join(", ")}</p>}{item.location_consent && item.latitude !== null && item.longitude !== null && <p>Consented map pin: {Number(item.latitude).toFixed(3)}, {Number(item.longitude).toFixed(3)}</p>}<div className="report-evidence-links">{(assignedEvidence?.data ?? []).filter(file => file.case_id === item.id).map(file => <a key={file.id} href={`/action-taker/dashboard/case-evidence/${encodeURIComponent(file.id)}`}>{file.original_name}</a>)}</div></div></li>)}</ul>}</section>}
    {reports && <section className="panel"><h2>{role === "user" ? t.recent : t.assigned}</h2>
      {reports.error ? <p role="alert">{t.reportsError}</p> : reports.data.length ?
        <ul className="grid gap-3">{reports.data.map(report => {
          const state = reportStatuses.find(value => value === report.status);
          return <li key={report.id}><strong className="break-words">{t.report} {report.id}</strong>
            <p>{t.status} · {state ? t[state] : report.status}</p>
            {"description" in report && <p className="whitespace-pre-wrap break-words" dir="auto">{String(report.description)}</p>}
          </li>;
        })}</ul> : <p>{t.empty}</p>}
    </section>}
    {role === "administrator" && <section className="panel"><h2>{t.resources}</h2>
      {process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL ? <WorkshopDraft labels={{ draft: t.draft, drafting: t.drafting, draftUnavailable: t.draftUnavailable }} /> : <p>{t.draftUnavailable}</p>}
    </section>}
    {memberships && <MembershipReview rows={Array.isArray(memberships.data) ? memberships.data : []} error={Boolean(memberships.error)} feedback={review} />}
    <Link href="/resources">{t.resources}</Link>
  </section>;
}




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
  return <section className="shell content">
    <h1>{t[role]} · {t.workspace}</h1>
    {role === "user" && <div><Button asChild className="cycle-help"><a href="/help" lang="en"><Siren size={18} aria-hidden /> Help</a></Button></div>}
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




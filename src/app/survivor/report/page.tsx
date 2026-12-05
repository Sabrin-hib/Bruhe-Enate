import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { requireWorkspace } from "@/lib/session";
import { getLanguage } from "@/lib/i18n/server";
import { safetyCopy } from "@/lib/i18n/safety";
import { getSpeechCapabilities } from "@/lib/speech/providers";
import { ReportForm } from "./report-form";

export const dynamic = "force-dynamic";

export default async function SurvivorReportPage() {
  const { db, user } = await requireWorkspace("user");
  const [{ data: cases, error }, { data: evidence }, { locale, t }] = await Promise.all([
    db.from("survivor_cases").select("id,case_reference,state,created_at,submitted_at,violence_type,incident_date,incident_time,description,safety_situation,perpetrator_relationship,children_affected,preferred_assistance,safe_contact_method,safe_contact_time,region,zone,woreda,city,latitude,longitude,location_precision,location_consent,recipient_consent,submission_consent,authorized_services,voice_transcript,voice_transcript_language,voice_transcription_method,voice_transcription_provider,voice_transcript_approved_at,voice_translation,voice_translation_language,voice_translation_provider,voice_translation_approved_at")
      .eq("reporter_id", user.id).order("created_at", { ascending: false }).limit(50),
    db.from("survivor_case_evidence").select("id,case_id,original_name,media_type,byte_size").eq("reporter_id", user.id).limit(200),
    getLanguage(),
  ]);
  const { lang } = safetyCopy(locale);
  const speechInfo = { ...getSpeechCapabilities(), translationConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL) };
  const rows = error || !cases ? [] : cases;
  const drafts = rows.filter(item => item.state === "draft");
  const history = rows.filter(item => item.state !== "draft");
  const evidenceByCase: Record<string, { id: string; original_name: string; media_type: string; byte_size: number }[]> = {};
  for (const item of evidence ?? []) {
    (evidenceByCase[item.case_id] ??= []).push({ id: item.id, original_name: item.original_name, media_type: item.media_type, byte_size: item.byte_size });
  }

  return <section className="shell report-page" lang={lang}>
    {lang !== locale && <p className="report-feedback" role="note" lang={locale}>{t.reviewNotice} Sensitive reporting form labels are currently shown in English.</p>}
    <Link className="report-back" href="/survivor"><ArrowLeft size={17} aria-hidden />Back to your private dashboard</Link>
    <div className="report-security"><ShieldCheck size={18} aria-hidden /><span>Protected by your signed-in account and private case access rules.</span></div>
    {error && <p className="report-feedback" role="alert">Your report history could not be loaded. You can retry after the connection is restored.</p>}
    <ReportForm initialDrafts={drafts} history={history} evidenceByCase={evidenceByCase} speechInfo={speechInfo} />
  </section>;
}

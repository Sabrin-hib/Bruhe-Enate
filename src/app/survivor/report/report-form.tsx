"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Trash2, UploadCloud } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { ReportLocationMap } from "@/components/reports/report-location-map";
import { VoiceReporter, type VoiceValue, type SpeechInfo } from "@/components/reports/voice-reporter";
import type { SpeechLocale } from "@/lib/speech/languages";
import { subscribePrivateRelease } from "@/lib/privacy/resources";
import { deleteReportDraft, finalizeReport, prepareEvidenceUpload, recordUploadedEvidence, saveReportDraft } from "./actions";

const violence = [["physical","Physical violence"],["sexual","Sexual violence"],["psychological","Emotional or psychological violence"],["domestic","Domestic violence"],["economic","Economic abuse"],["harassment","Sexual harassment"],["forced-marriage","Forced marriage"],["child-marriage","Child marriage"],["trafficking","Human trafficking"],["technology-abuse","Technology-facilitated abuse"],["fgm","Female genital mutilation"],["other","Other"],["prefer-not-to-say","Prefer not to specify"]];
const services = [["police","Police"],["legal","Legal assistance"],["healthcare","Healthcare"],["counselor","Counselor"],["social-worker","Social worker"],["women-protection","Women's protection organization"],["child-protection","Child protection organization"]];
const maxFileSize = 10 * 1024 * 1024;
const allowedMime = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain", "audio/webm", "audio/ogg", "audio/mpeg", "audio/mp3", "audio/mp4", "video/mp4", "video/webm"]);
const steps = ["Violence type", "Incident details", "Incident location", "Evidence", "Choose assistance", "Review and submit"];
type Evidence = { id: string; original_name: string; media_type: string; byte_size: number };
type Case = { id: string; case_reference: string; state: string; created_at: string; submitted_at: string | null; violence_type: string | null; incident_date: string | null; incident_time: string | null; description: string | null; safety_situation: string | null; perpetrator_relationship: string | null; children_affected: boolean | null; preferred_assistance: string[]; safe_contact_method: string | null; safe_contact_time: string | null; region: string | null; zone: string | null; woreda: string | null; city: string | null; latitude: number | null; longitude: number | null; location_precision: "approximate" | "exact" | null; location_consent: boolean; recipient_consent: boolean; submission_consent: boolean; authorized_services: string[]; voice_transcript: string | null; voice_transcript_language: SpeechLocale | null; voice_transcription_method: "provider" | "manual" | null; voice_transcription_provider: string | null; voice_transcript_approved_at: string | null; voice_translation: string | null; voice_translation_language: SpeechLocale | null; voice_translation_provider: string | null; voice_translation_approved_at: string | null };
const blank = (): Omit<Case, "id" | "case_reference" | "state" | "created_at" | "submitted_at"> => ({ violence_type: null, incident_date: null, incident_time: null, description: null, safety_situation: null, perpetrator_relationship: null, children_affected: null, preferred_assistance: [], safe_contact_method: null, safe_contact_time: null, region: null, zone: null, woreda: null, city: null, latitude: null, longitude: null, location_precision: null, location_consent: false, recipient_consent: false, submission_consent: false, authorized_services: [], voice_transcript: null, voice_transcript_language: null, voice_transcription_method: null, voice_transcription_provider: null, voice_transcript_approved_at: null, voice_translation: null, voice_translation_language: null, voice_translation_provider: null, voice_translation_approved_at: null });
const emptyVoice = (): VoiceValue => ({ transcript: "", transcriptLanguage: "en", transcriptionMethod: "", transcriptionProvider: "", transcriptApproved: false, translation: "", translationLanguage: "", translationProvider: "", translationApproved: false });

export function ReportForm({ initialDrafts, history, evidenceByCase, speechInfo }: { initialDrafts: Case[]; history: Case[]; evidenceByCase: Record<string, Evidence[]>; speechInfo: SpeechInfo }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [caseId, setCaseId] = useState("");
  const [reference, setReference] = useState("");
  const [form, setForm] = useState(blank());
  const [files, setFiles] = useState<File[]>([]);
  const [savedEvidence, setSavedEvidence] = useState<Evidence[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [voice, setVoice] = useState<VoiceValue>(emptyVoice());
  const [recording, setRecording] = useState(false);
  const reportVoice = useCallback((value: VoiceValue) => setVoice(value), []);
  const markRecording = useCallback((active: boolean) => setRecording(active), []);
  const changeAudioFile = useCallback((file: File | null) => {
    setAudioFile(file);
    setFiles(current => {
      const remaining = audioFile ? current.filter(item => item !== audioFile) : current;
      return file ? [...remaining, file] : remaining;
    });
  }, [audioFile]);
  useEffect(() => subscribePrivateRelease(() => {
    setForm(blank()); setFiles([]); setAudioFile(null); setVoice(emptyVoice()); setSavedEvidence([]);
    setCaseId(""); setReference(""); setFeedback(""); setSubmitted(false); setRecording(false);
  }), []);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) { setForm(current => ({ ...current, [key]: value })); }
  function selectDraft(draft: Case) {
    setCaseId(draft.id); setReference(draft.case_reference); setStep(0); setSubmitted(false); setSavedEvidence(evidenceByCase[draft.id] ?? []);
    setForm({ violence_type: draft.violence_type, incident_date: draft.incident_date, incident_time: draft.incident_time, description: draft.description, safety_situation: draft.safety_situation, perpetrator_relationship: draft.perpetrator_relationship, children_affected: draft.children_affected, preferred_assistance: draft.preferred_assistance ?? [], safe_contact_method: draft.safe_contact_method, safe_contact_time: draft.safe_contact_time, region: draft.region, zone: draft.zone, woreda: draft.woreda, city: draft.city, latitude: draft.latitude, longitude: draft.longitude, location_precision: draft.location_precision ?? "approximate", location_consent: draft.location_consent, recipient_consent: draft.recipient_consent, submission_consent: draft.submission_consent, authorized_services: draft.authorized_services ?? [], voice_transcript: draft.voice_transcript, voice_transcript_language: draft.voice_transcript_language, voice_transcription_method: draft.voice_transcription_method, voice_transcription_provider: draft.voice_transcription_provider, voice_transcript_approved_at: draft.voice_transcript_approved_at, voice_translation: draft.voice_translation, voice_translation_language: draft.voice_translation_language, voice_translation_provider: draft.voice_translation_provider, voice_translation_approved_at: draft.voice_translation_approved_at });
    setFiles([]); setAudioFile(null); setVoice({ ...emptyVoice(), transcript: draft.voice_transcript ?? "", transcriptLanguage: draft.voice_transcript_language ?? "en", transcriptionMethod: draft.voice_transcription_method ?? "", transcriptionProvider: draft.voice_transcription_provider ?? "", transcriptApproved: Boolean(draft.voice_transcript_approved_at), translation: draft.voice_translation ?? "", translationLanguage: draft.voice_translation_language ?? "", translationProvider: draft.voice_translation_provider ?? "", translationApproved: Boolean(draft.voice_translation_approved_at) }); setFeedback(`Draft ${draft.case_reference} opened.`);
  }
  function newDraft() { setCaseId(""); setReference(""); setForm(blank()); setFiles([]); setAudioFile(null); setVoice(emptyVoice()); setSavedEvidence([]); setStep(0); setSubmitted(false); setFeedback("New report started. It is not submitted until you choose Submit report."); }
  function toggle(key: "preferred_assistance" | "authorized_services", value: string) { update(key, form[key].includes(value) ? form[key].filter(item => item !== value) : [...form[key], value]); }

  function validateStep() {
    if (step === 0 && !form.violence_type) return "Choose a violence type or prefer not to specify.";
    if (step === 1 && form.description && form.description.length > 10000) return "Description must be 10,000 characters or fewer.";
    if (step === 4 && !form.authorized_services.length) return "Choose at least one recipient service.";
    if (step === 4 && !form.recipient_consent) return "Please review and confirm which service types you authorize.";
    return "";
  }
  function next() { if (recording) { setFeedback("Stop the recording before changing report steps."); return; } const error = validateStep(); if (error) { setFeedback(error); return; } setFeedback(""); setStep(value => Math.min(5, value + 1)); }

  async function persist(submit: boolean, finalConsent = false) {
    if (recording) { setFeedback("Stop the recording before saving or submitting this report."); return; }
    setBusy(true); setFeedback("");
    try {
      const saved = await saveReportDraft({ violenceType: form.violence_type, incidentDate: form.incident_date, incidentTime: form.incident_time, description: form.description, safetySituation: form.safety_situation, relationship: form.perpetrator_relationship, childrenAffected: form.children_affected, preferredAssistance: form.preferred_assistance, contactMethod: form.safe_contact_method, contactTime: form.safe_contact_time, region: form.region, zone: form.zone, woreda: form.woreda, city: form.city, latitude: form.latitude, longitude: form.longitude, locationPrecision: form.location_precision, locationConsent: form.location_consent, recipientConsent: form.recipient_consent, submissionConsent: finalConsent || form.submission_consent, authorizedServices: form.authorized_services, voiceTranscript: voice.transcript, voiceTranscriptLanguage: voice.transcriptLanguage, voiceTranscriptionMethod: voice.transcriptionMethod, voiceTranscriptionProvider: voice.transcriptionProvider, voiceTranscriptApproved: voice.transcriptApproved, voiceTranslation: voice.translation, voiceTranslationLanguage: voice.translationLanguage, voiceTranslationProvider: voice.translationProvider, voiceTranslationApproved: voice.translationApproved }, caseId || undefined);
      if (!saved.ok) { setFeedback(saved.message); return; }
      setCaseId(saved.id); setReference(saved.reference);

      if (files.length) {
        const config = supabaseConfig();
        if (!config) { setFeedback("Supabase is not configured, so evidence cannot be uploaded yet. Your draft is saved without those files."); return; }
        const browserDb = createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
        for (const file of files) {
          if (!allowedMime.has(file.type) || file.size < 1 || file.size > maxFileSize) { setFeedback(`${file.name}: this file type or size is not allowed (maximum 10 MB).`); return; }
          const upload = await prepareEvidenceUpload(saved.id, file.name, file.type, file.size);
          if (!upload.ok) { setFeedback(upload.message); return; }
          const { error } = await browserDb.storage.from("survivor-case-evidence").uploadToSignedUrl(upload.path, upload.token, file, { contentType: file.type, upsert: false });
          if (error) { setFeedback("Evidence upload did not complete. Your report remains a draft; check your connection and retry."); return; }
          const metadata = await recordUploadedEvidence(saved.id, upload.path, file.name, file.type, file.size);
          if (!metadata.ok) { setFeedback(metadata.message); return; }
          setFiles(current => current.filter(item => item !== file));
          setSavedEvidence(current => [...current, { id: metadata.id, original_name: file.name, media_type: file.type, byte_size: file.size }]);
          if (file === audioFile) setAudioFile(null);
        }
      }
      if (submit) {
        const result = await finalizeReport(saved.id);
        if (!result.ok) { setFeedback(result.message); return; }
        setReference(result.reference); setSubmitted(true); setFeedback("Your report was submitted securely. Keep this case reference for follow-up.");
        router.refresh();
      } else {
        setFeedback(`Draft saved securely on this account. Case reference: ${saved.reference}`); router.refresh();
      }
    } catch {
      setFeedback("We could not reach the secure reporting service. No submission confirmation was received.");
    } finally { setBusy(false); }
  }

  async function removeDraft(id: string) {
    if (!window.confirm("Delete this draft and its uploaded evidence? This cannot be undone.")) return;
    setBusy(true);
    try {
      const deleted = await deleteReportDraft(id);
      if (!deleted.ok) { setFeedback(deleted.message); return; }
      if (caseId === id) newDraft();
      setFeedback("Draft and its evidence were deleted."); router.refresh();
    } catch { setFeedback("Could not delete the draft. Please retry."); }
    finally { setBusy(false); }
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);
    const invalid = incoming.find(f => !allowedMime.has(f.type) || f.size < 1 || f.size > maxFileSize);
    if (invalid) { setFeedback(`${invalid.name}: allowed types are images, PDF, plain text, audio, and video up to 10 MB each.`); return; }
    if (incoming.length + files.length + savedEvidence.length > 8) { setFeedback("A case can include up to 8 evidence files."); return; }
    setFiles(current => [...current, ...incoming]);
    const audio = incoming.filter(file => file.type.startsWith("audio/")).at(-1);
    if (audio) setAudioFile(audio);
    setFeedback("");
  }

  return <div className="report-layout">
    <div className="report-topline"><div><p className="report-kicker">Private reporting</p><h1>Report an incident</h1><p className="report-intro">Share only what feels safe. You can skip optional questions and save a draft at any time.</p></div><div className="report-case-ref">{reference ? <>Case reference<br /><strong>{reference}</strong></> : "Confidential case"}</div></div>
    <aside className="report-privacy" aria-label="Confidentiality information"><strong>Your privacy</strong><span>Only your account and, if you choose to submit, the authorized services shown in your consent can access this case. Drafts are private to your account.</span></aside>
    {feedback && <p role="status" aria-live="polite" className="report-feedback">{feedback}</p>}
    {submitted ? <section className="panel report-confirmation"><span className="report-success-icon"><Check aria-hidden /></span><h2>Report submitted</h2><p>Your case reference is <strong>{reference}</strong>. The case is saved in Tilla and awaits an authorized administrator's assignment. This does not mean a recipient has acknowledged it or dispatched assistance.</p><p>For immediate danger, use Help to see direct calling options. Do not wait for a digital response.</p><div className="report-inline"><Button asChild variant="outline"><a href="/help">Open Help options</a></Button><Button type="button" onClick={newDraft}>Start another report</Button></div></section> : <>
      <nav className="report-stepper" aria-label="Report steps">{steps.map((label, index) => <button type="button" key={label} className={step === index ? "active" : index < step ? "complete" : ""} onClick={() => { if (!recording && index < step) setStep(index); }} disabled={recording} aria-current={step === index ? "step" : undefined}><span>{index + 1}</span><span>{label}</span></button>)}</nav>
      <section className="panel report-step-panel" aria-labelledby="step-heading"><div className="report-step-heading"><div><p className="report-kicker">Step {step + 1} of 6</p><h2 id="step-heading">{steps[step]}</h2></div><span>Optional fields can be left blank.</span></div>
        {step === 0 && <fieldset className="report-options"><legend>What type of violence or abuse would you like to report?</legend>{violence.map(([value, label]) => <label className="report-option" key={value}><input type="radio" name="violenceType" checked={form.violence_type === value} onChange={() => update("violence_type", value)} /><span>{label}</span></label>)}</fieldset>}
        {step === 1 && <div className="report-fields">
          <div className="report-field-row"><label>Incident date (optional)<input type="date" max={new Date().toISOString().slice(0, 10)} value={form.incident_date ?? ""} onChange={e => update("incident_date", e.target.value || null)} /></label><label>Approximate time<input type="time" value={form.incident_time ?? ""} onChange={e => update("incident_time", e.target.value || null)} /></label></div>
          <label>What happened? <span className="report-muted">(optional)</span><textarea maxLength={10000} rows={6} value={form.description ?? ""} onChange={e => update("description", e.target.value || null)} placeholder="Share only what you feel comfortable sharing." /></label><div className="report-muted">{(form.description ?? "").length}/10,000 characters. Avoid adding identifying information unless necessary for assistance.</div>
          <label>Are you safe right now?<select value={form.safety_situation ?? ""} onChange={e => update("safety_situation", (e.target.value || null) as typeof form.safety_situation)}><option value="">Prefer not to answer</option><option value="safe-now">Yes, I feel safe right now</option><option value="not-safe">No, I may be in danger</option><option value="unsure">I am not sure</option></select></label>
          <label>Relationship to the person involved (optional)<input maxLength={200} value={form.perpetrator_relationship ?? ""} onChange={e => update("perpetrator_relationship", e.target.value || null)} placeholder="For example, partner, relative, colleague" /></label>
          <fieldset className="report-options"><legend>Are children affected? (optional)</legend><label className="report-option"><input type="radio" name="children" checked={form.children_affected === true} onChange={() => update("children_affected", true)} />Yes</label><label className="report-option"><input type="radio" name="children" checked={form.children_affected === false} onChange={() => update("children_affected", false)} />No</label><label className="report-option"><input type="radio" name="children" checked={form.children_affected === null} onChange={() => update("children_affected", null)} />Prefer not to answer</label></fieldset>
          <fieldset className="report-options"><legend>What assistance would you prefer? (optional)</legend>{services.map(([value,label]) => <label className="report-option" key={value}><input type="checkbox" checked={form.preferred_assistance.includes(value)} onChange={() => toggle("preferred_assistance", value)} />{label}</label>)}</fieldset>
          <div className="report-field-row"><label>Safe way to contact you<select value={form.safe_contact_method ?? ""} onChange={e => update("safe_contact_method", (e.target.value || null) as typeof form.safe_contact_method)}><option value="">Skip</option><option value="phone">Phone call</option><option value="sms">SMS</option><option value="email">Email</option><option value="in-person">In person</option><option value="none">Do not contact me</option></select></label><label>Safe time or instructions<input maxLength={120} value={form.safe_contact_time ?? ""} onChange={e => update("safe_contact_time", e.target.value || null)} placeholder="Optional" /></label></div>
        </div>}
        {step === 2 && <div className="report-fields"><p>Location is optional. GPS is requested only when you press the button and grant browser permission. Coordinates are not saved unless you also consent below.</p><div className="report-field-row">{([["region","Region"],["zone","Zone"],["woreda","Woreda"]] as const).map(([key,label]) => <label key={key}>{label}<input maxLength={120} value={form[key] ?? ""} onChange={e => update(key,e.target.value || null)} /></label>)}</div><label>City or locality<input maxLength={120} value={form.city ?? ""} onChange={e => update("city",e.target.value || null)} /></label><ReportLocationMap point={form.latitude !== null && form.longitude !== null ? { lat: form.latitude, lng: form.longitude } : null} onPoint={point => { update("latitude", point?.lat ?? null); update("longitude", point?.lng ?? null); }} consent={form.location_consent} onConsent={value => update("location_consent", value)} precision={form.location_precision ?? "approximate"} onPrecision={value => update("location_precision", value)} /></div>}
        {step === 3 && <div className="report-fields"><p>Evidence is optional. Images, documents, audio, and video are stored in private case storage when you save or submit. Maximum 8 files, 10 MB each.</p><label className="report-upload"><UploadCloud size={27} aria-hidden /><span>Select image, document, or video evidence</span><input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,video/mp4,video/webm" onChange={e => addFiles(e.target.files)} /></label><VoiceReporter key={caseId || "new-case"} value={voice} onChange={reportVoice} audioFile={audioFile} onAudioFileChange={changeAudioFile} provider={speechInfo} onMicrophoneActive={markRecording} />{files.length > 0 && <ul className="report-file-list">{files.map((file,index) => <li key={`${file.name}-${index}`}><span>{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => { if (file === audioFile) { setAudioFile(null); setVoice(emptyVoice()); } setFiles(current => current.filter((_,i) => i !== index)); }}><Trash2 size={17} aria-hidden /></button></li>)}</ul>}{savedEvidence.length > 0 && <div><h3>Saved evidence</h3><ul className="report-file-list">{savedEvidence.map(file => <li key={file.id}><span>{file.original_name}</span><a href={`/survivor/report/evidence/${encodeURIComponent(file.id)}`}>Open private file link</a></li>)}</ul></div>}<p className="report-muted">Please submit evidence only if it is safe for you. Do not upload anything you do not have permission to share.</p></div>}
        {step === 4 && <div className="report-fields"><p>Choose the service types you explicitly authorize to receive this report. Submission saves it securely in Tilla; it does not automatically contact an external service. An administrator may assign the case to an approved action taker for a selected service type. Submission does not mean a service has received or acknowledged it.</p><fieldset className="report-options"><legend>Authorized recipients <span aria-hidden="true">*</span></legend>{services.map(([value,label]) => <label className="report-option" key={value}><input type="checkbox" checked={form.authorized_services.includes(value)} onChange={() => toggle("authorized_services", value)} />{label}</label>)}</fieldset><label className="report-consent"><input type="checkbox" checked={form.recipient_consent} onChange={e => update("recipient_consent", e.target.checked)} /> I understand this report will be visible to my account and may be shared with the service types selected above so they can consider assistance.</label></div>}
        {step === 5 && <div className="report-review"><h3>Review your report</h3><dl>{[["Violence type", violence.find(([value]) => value === form.violence_type)?.[1] ?? "Not specified"],["Date and time", [form.incident_date,form.incident_time].filter(Boolean).join(" · ") || "Not specified"],["Description",form.description || "Not provided"],["Voice transcription",voice.transcript ? `${voice.transcriptApproved ? "Approved" : "Not approved"} · ${voice.transcriptLanguage || "language not selected"}\n${voice.transcript}` : "Not included"],["Voice translation",voice.translation ? `${voice.translationApproved ? "Approved" : "Not approved"} · ${voice.translationLanguage || "language not selected"}\n${voice.translation}` : "Not included"],["Current safety",form.safety_situation ?? "Not specified"],["Relationship",form.perpetrator_relationship ?? "Not specified"],["Children affected",form.children_affected === null ? "Not specified" : form.children_affected ? "Yes" : "No"],["Location",[form.region,form.zone,form.woreda,form.city].filter(Boolean).join(", ") || "Not specified"],["Map pin",form.location_consent && form.latitude !== null ? `${form.location_precision} coordinates selected` : "Not shared"],["Evidence",`${savedEvidence.length + files.length} file(s)`],["Authorized recipient services",services.filter(([value]) => form.authorized_services.includes(value)).map(([,label]) => label).join(", ") || "None selected"],["Safe contact method",form.safe_contact_method ?? "Not provided"]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><label className="report-consent"><input type="checkbox" required id="final-consent" /> I have reviewed this information and consent to submit it to the selected recipient services.</label><p className="report-muted">After submission, the report is no longer an editable draft. You can contact the services directly if urgent assistance is needed.</p></div>}
        <div className="report-controls">{step > 0 && <Button type="button" variant="outline" disabled={recording} onClick={() => setStep(value => value - 1)}><ChevronLeft size={17} aria-hidden />Back</Button>}<div className="report-controls-end">{step < 5 ? <><Button type="button" variant="outline" disabled={busy || recording} onClick={() => void persist(false)}>{busy ? "Saving…" : "Save draft"}</Button><Button type="button" disabled={recording} onClick={next}>Continue<ChevronRight size={17} aria-hidden /></Button></> : <><Button type="button" variant="outline" disabled={busy || recording} onClick={() => void persist(false)}>{busy ? "Saving…" : "Save as draft"}</Button><Button type="button" disabled={busy || recording} onClick={() => { if ((voice.transcript.trim() && !voice.transcriptApproved) || (voice.translation.trim() && !voice.translationApproved)) { setFeedback("Review and approve the transcription or translation in the Evidence step before submitting."); setStep(3); return; } const box = document.getElementById("final-consent") as HTMLInputElement | null; if (!box?.checked) { setFeedback("Please confirm your consent before submission."); box?.focus(); return; } void persist(true, true); }}>{busy ? "Submitting securely…" : "Submit report"}</Button></>}</div></div>
      </section>
    </>}
    {(initialDrafts.length > 0 || history.length > 0) && <section className="panel report-history"><div className="report-history-heading"><div><p className="report-kicker">Your account</p><h2>Report history</h2></div><Button type="button" variant="outline" onClick={newDraft}>New report</Button></div>{initialDrafts.length > 0 && <><h3>Saved drafts</h3><ul>{initialDrafts.map(draft => <li key={draft.id}><button type="button" className="report-case-link" onClick={() => selectDraft(draft)}><span><strong>{draft.case_reference}</strong><small>Draft · {draft.created_at.slice(0,10)}</small></span></button><button type="button" aria-label={`Delete draft ${draft.case_reference}`} disabled={busy} onClick={() => void removeDraft(draft.id)}><Trash2 size={18} aria-hidden />Delete</button></li>)}</ul></>}{history.length > 0 && <><h3>Submitted reports</h3><ul>{history.map(item => <li key={item.id}><span><strong>{item.case_reference}</strong><small>{item.submitted_at?.slice(0,10) ?? item.created_at.slice(0,10)} · {item.state}</small></span><div className="report-evidence-links">{(evidenceByCase[item.id] ?? []).map(file => <a key={file.id} href={`/survivor/report/evidence/${encodeURIComponent(file.id)}`}>{file.original_name}</a>)}</div></li>)}</ul></>}{!history.length && !initialDrafts.length && <p>No reports have been saved on this account.</p>}</section>}
    <p className="report-disclaimer">Information on this page is confidential and is shared only according to your choices and account permissions. If you are in immediate danger, use the Help button or call local emergency services directly.</p>
  </div>;
}

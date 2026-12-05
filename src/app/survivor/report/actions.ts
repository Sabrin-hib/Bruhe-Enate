"use server";

import { requireWorkspace } from "@/lib/session";

const violenceTypes = ["physical", "sexual", "psychological", "domestic", "economic", "harassment", "forced-marriage", "child-marriage", "trafficking", "technology-abuse", "fgm", "other", "prefer-not-to-say"] as const;
const assistanceTypes = ["police", "legal", "healthcare", "counselor", "social-worker", "women-protection", "child-protection"] as const;
const mimeTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain", "audio/webm", "audio/ogg", "audio/mpeg", "audio/mp3", "audio/mp4", "video/mp4", "video/webm"] as const;
const voiceLocales = ["en", "am", "ti", "om", "aa", "so"] as const;
const safeText = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) || null : null;
function validDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value || date > new Date(`${new Date().toISOString().slice(0, 10)}T23:59:59Z`) ? null : value;
}

function normalize(input: Record<string, unknown>) {
  const violence = typeof input.violenceType === "string" && violenceTypes.includes(input.violenceType as typeof violenceTypes[number]) ? input.violenceType : null;
  const services = Array.isArray(input.authorizedServices) ? [...new Set(input.authorizedServices.filter((v): v is string => typeof v === "string" && assistanceTypes.includes(v as typeof assistanceTypes[number])))].slice(0, 7) : [];
  const preferred = Array.isArray(input.preferredAssistance) ? [...new Set(input.preferredAssistance.filter((v): v is string => typeof v === "string" && assistanceTypes.includes(v as typeof assistanceTypes[number])))].slice(0, 7) : [];
  const consent = input.locationConsent === true;
  const lat = Number(input.latitude), lng = Number(input.longitude);
  const hasPoint = consent && Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
  const precision = hasPoint && ["approximate", "exact"].includes(String(input.locationPrecision)) ? input.locationPrecision as "approximate" | "exact" : null;
  const digits = precision === "approximate" ? 2 : 5;
  const transcript = safeText(input.voiceTranscript, 10000);
  const translation = safeText(input.voiceTranslation, 10000);
  const locale = (value: unknown) => typeof value === "string" && voiceLocales.includes(value as typeof voiceLocales[number]) ? value : null;
  return {
    violence_type: violence,
    incident_date: validDate(input.incidentDate),
    incident_time: typeof input.incidentTime === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(input.incidentTime) ? input.incidentTime : null,
    description: safeText(input.description, 10000),
    safety_situation: ["safe-now", "not-safe", "unsure"].includes(String(input.safetySituation)) ? input.safetySituation : null,
    perpetrator_relationship: safeText(input.relationship, 200),
    children_affected: typeof input.childrenAffected === "boolean" ? input.childrenAffected : null,
    preferred_assistance: preferred,
    safe_contact_method: ["phone", "sms", "email", "in-person", "none"].includes(String(input.contactMethod)) ? input.contactMethod : null,
    safe_contact_time: safeText(input.contactTime, 120),
    region: consent ? safeText(input.region, 120) : null, zone: consent ? safeText(input.zone, 120) : null, woreda: consent ? safeText(input.woreda, 120) : null, city: consent ? safeText(input.city, 120) : null,
    latitude: hasPoint ? Number(lat.toFixed(digits)) : null, longitude: hasPoint ? Number(lng.toFixed(digits)) : null,
    location_precision: precision,
    location_consent: consent, recipient_consent: input.recipientConsent === true,
    submission_consent: input.submissionConsent === true, authorized_services: services,
    voice_transcript: transcript,
    voice_transcript_language: locale(input.voiceTranscriptLanguage),
    voice_transcription_method: transcript && input.voiceTranscriptionMethod === "manual" ? "manual" : transcript && input.voiceTranscriptionMethod === "provider" ? "provider" : null,
    voice_transcription_provider: transcript && input.voiceTranscriptionMethod === "provider" ? safeText(input.voiceTranscriptionProvider, 100) : null,
    voice_transcript_approved_at: transcript && input.voiceTranscriptApproved === true ? new Date().toISOString() : null,
    voice_translation: translation,
    voice_translation_language: locale(input.voiceTranslationLanguage),
    voice_translation_provider: translation ? safeText(input.voiceTranslationProvider, 100) : null,
    voice_translation_approved_at: translation && input.voiceTranslationApproved === true ? new Date().toISOString() : null,
  };
}

export async function saveReportDraft(input: Record<string, unknown>, caseId?: string) {
  const { db, user } = await requireWorkspace("user");
  if (typeof input.incidentDate === "string" && input.incidentDate && !validDate(input.incidentDate)) return { ok: false as const, message: "Enter a valid incident date that is not in the future." };
  if (typeof input.incidentTime === "string" && input.incidentTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.incidentTime)) return { ok: false as const, message: "Enter a valid approximate time." };
  if (typeof input.description === "string" && input.description.length > 10000) return { ok: false as const, message: "Description must be 10,000 characters or fewer." };
  const data = normalize(input);
  if (caseId) {
    const { data: saved, error } = await db.from("survivor_cases").update(data).eq("id", caseId).eq("reporter_id", user.id).eq("state", "draft").select("id,case_reference").maybeSingle();
    if (error || !saved) return { ok: false as const, message: "The draft could not be saved. Please try again." };
    return { ok: true as const, id: saved.id as string, reference: saved.case_reference as string };
  }
  const { data: saved, error } = await db.from("survivor_cases").insert({ ...data, reporter_id: user.id }).select("id,case_reference").single();
  if (error || !saved) return { ok: false as const, message: "The draft could not be saved. Please try again." };
  return { ok: true as const, id: saved.id as string, reference: saved.case_reference as string };
}

export async function finalizeReport(caseId: string) {
  const { db } = await requireWorkspace("user");
  const { data, error } = await db.rpc("submit_tilla_case", { p_case: caseId }).maybeSingle<{ case_reference: string }>();
  if (error || !data?.case_reference) return { ok: false as const, message: "The report was not submitted. Your saved draft is still available." };
  return { ok: true as const, reference: data.case_reference as string };
}

export async function deleteReportDraft(caseId: string) {
  const { db, user } = await requireWorkspace("user");
  const { data: evidence, error: evidenceError } = await db.from("survivor_case_evidence").select("object_path").eq("case_id", caseId).eq("reporter_id", user.id);
  if (evidenceError) return { ok: false, message: "Could not verify the draft's evidence." };
  if (evidence?.length) {
    const { error } = await db.storage.from("survivor-case-evidence").remove(evidence.map(item => item.object_path));
    if (error) return { ok: false, message: "Evidence could not be removed; the draft was kept." };
  }
  const { data, error } = await db.rpc("delete_tilla_case_draft", { p_case: caseId });
  return { ok: !error && data === true, message: error || data !== true ? "The draft could not be deleted." : "Draft deleted." };
}

export async function prepareEvidenceUpload(caseId: string, name: string, mediaType: string, byteSize: number) {
  const { db, user } = await requireWorkspace("user");
  const cleanName = name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "evidence";
  if (!mimeTypes.includes(mediaType as typeof mimeTypes[number]) || !Number.isInteger(byteSize) || byteSize < 1 || byteSize > 10 * 1024 * 1024) return { ok: false as const, message: "File type or size is not allowed." };
  const { data: record, error: caseError } = await db.from("survivor_cases").select("id").eq("id", caseId).eq("reporter_id", user.id).eq("state", "draft").maybeSingle();
  if (caseError || !record) return { ok: false as const, message: "The draft is unavailable. Please sign in again." };
  const { count, error: countError } = await db.from("survivor_case_evidence").select("id", { count: "exact", head: true }).eq("case_id", caseId);
  if (countError || (count ?? 0) >= 8) return { ok: false as const, message: "This case already has the maximum of 8 evidence files." };
  const path = `${user.id}/${caseId}/${crypto.randomUUID()}-${cleanName}`;
  const { data, error } = await db.storage.from("survivor-case-evidence").createSignedUploadUrl(path, { upsert: false });
  if (error || !data?.token) return { ok: false as const, message: "Could not prepare a private upload. Your draft is saved." };
  return { ok: true as const, path, token: data.token };
}

export async function recordUploadedEvidence(caseId: string, path: string, name: string, mediaType: string, byteSize: number) {
  const { db, user } = await requireWorkspace("user");
  if (!path.startsWith(`${user.id}/${caseId}/`) || !mimeTypes.includes(mediaType as typeof mimeTypes[number]) || !Number.isInteger(byteSize) || byteSize < 1 || byteSize > 10 * 1024 * 1024) return { ok: false as const, message: "Evidence could not be attached to this case." };
  const { data: row, error } = await db.from("survivor_case_evidence").insert({ case_id: caseId, reporter_id: user.id, object_path: path, original_name: name.slice(0, 180), media_type: mediaType, byte_size: byteSize }).select("id").single();
  if (error) {
    await db.storage.from("survivor-case-evidence").remove([path]);
    return { ok: false as const, message: "Evidence could not be registered. The draft is still available." };
  }
  return { ok: true as const, id: row.id as string };
}

"use client";

import { useEffect, useRef, useState } from "react";
import { AudioLines, Mic, Pause, Play, Square, Trash2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { disownPrivateCleanup, privateEvidencePreview, registerPrivateCleanup, ownPrivateMedia, subscribePrivateRelease } from "@/lib/privacy/resources";
import { speechLocaleLabels, type SpeechLocale } from "@/lib/speech/languages";

export type VoiceValue = {
  transcript: string;
  transcriptLanguage: SpeechLocale | "";
  transcriptionMethod: "provider" | "manual" | "";
  transcriptionProvider: string;
  transcriptApproved: boolean;
  translation: string;
  translationLanguage: SpeechLocale | "";
  translationProvider: string;
  translationApproved: boolean;
};
export type SpeechInfo = { provider: string | null; location: string | null; locales: SpeechLocale[]; translationConfigured: boolean };
const audioTypes = new Set(["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp3", "audio/mp4"]);
const languages = Object.keys(speechLocaleLabels) as SpeechLocale[];
const maxAudioSize = 10 * 1024 * 1024;
const maxTranscriptionSize = 3 * 1024 * 1024;
const emptyVoice = (): VoiceValue => ({ transcript: "", transcriptLanguage: "en", transcriptionMethod: "", transcriptionProvider: "", transcriptApproved: false, translation: "", translationLanguage: "", translationProvider: "", translationApproved: false });
const durationText = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export function VoiceReporter({ value, onChange, audioFile, onAudioFileChange, provider, onMicrophoneActive }: {
  value: VoiceValue; onChange: (value: VoiceValue) => void; audioFile: File | null;
  onAudioFileChange: (file: File | null) => void; provider: SpeechInfo; onMicrophoneActive: (active: boolean) => void;
}) {
  const [recordState, setRecordState] = useState<"idle" | "recording" | "paused" | "stopping" | "ready">("idle");
  const [duration, setDuration] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [transcriptConsent, setTranscriptConsent] = useState(false);
  const [translationConsent, setTranslationConsent] = useState(false);
  const [transcriptionReview, setTranscriptionReview] = useState(false);
  const [translationReview, setTranslationReview] = useState(false);
  const [translationTarget, setTranslationTarget] = useState<SpeechLocale | "">("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const cleanup = useRef<(() => void) | null>(null);
  const pendingRequest = useRef<AbortController | null>(null);
  const pendingRequestCleanup = useRef<(() => void) | null>(null);
  const cancelled = useRef(false);
  const elapsed = useRef(0);
  const segmentStarted = useRef(0);
  const activeCallback = useRef(onMicrophoneActive);
  const parentCallbacks = useRef({ onChange, onAudioFileChange });
  activeCallback.current = onMicrophoneActive;
  parentCallbacks.current = { onChange, onAudioFileChange };

  useEffect(() => {
    setTranscriptConsent(false); setTranslationConsent(false);
    if (!audioFile) { setPreviewUrl(""); return; }
    const preview = privateEvidencePreview(audioFile);
    setPreviewUrl(preview.url);
    return () => { preview.revoke(); };
  }, [audioFile]);

  useEffect(() => {
    if (value.translationLanguage) setTranslationTarget(value.translationLanguage);
  }, [value.translationLanguage]);

  useEffect(() => {
    if (recordState !== "recording") return;
    const timer = window.setInterval(() => {
      const now = elapsed.current + (Date.now() - segmentStarted.current);
      const next = Math.floor(now / 1000);
      setDuration(next);
      if (now >= 180000) stopRecording();
    }, 250);
    return () => window.clearInterval(timer);
  }, [recordState]);

  useEffect(() => {
    const stopInBackground = () => {
      if (document.visibilityState !== "visible" && recorder.current && recorder.current.state !== "inactive") {
        setStatus("Recording stopped because this page moved to the background.");
        stopRecording();
      }
    };
    document.addEventListener("visibilitychange", stopInBackground);
    window.addEventListener("pagehide", stopInBackground);
    return () => { document.removeEventListener("visibilitychange", stopInBackground); window.removeEventListener("pagehide", stopInBackground); };
  }, []);

  useEffect(() => () => {
    cleanup.current?.(); cleanup.current = null; activeCallback.current(false);
    pendingRequestCleanup.current?.(); pendingRequestCleanup.current = null; pendingRequest.current = null;
  }, []);

  useEffect(() => subscribePrivateRelease(() => {
    pendingRequestCleanup.current?.(); pendingRequestCleanup.current = null; pendingRequest.current = null;
    cleanup.current?.(); cleanup.current = null;
    parentCallbacks.current.onAudioFileChange(null); parentCallbacks.current.onChange(emptyVoice());
    setRecordState("idle"); setDuration(0); setStatus(""); setBusy(false);
    setTranscriptConsent(false); setTranslationConsent(false); setTranscriptionReview(false); setTranslationReview(false);
  }), []);

  function update(changes: Partial<VoiceValue>) { onChange({ ...value, ...changes }); }
  function startPrivateRequest() {
    const controller = new AbortController();
    const release = registerPrivateCleanup(() => controller.abort());
    pendingRequest.current = controller; pendingRequestCleanup.current = release;
    return { controller, release };
  }
  function finishPrivateRequest(controller: AbortController, release: () => void) {
    disownPrivateCleanup(release);
    if (pendingRequest.current === controller) pendingRequest.current = null;
    if (pendingRequestCleanup.current === release) pendingRequestCleanup.current = null;
  }
  function removeAudio() {
    pendingRequestCleanup.current?.(); pendingRequestCleanup.current = null; pendingRequest.current = null;
    onAudioFileChange(null); onChange(emptyVoice()); setTranscriptionReview(false); setTranslationReview(false);
    setDuration(0); elapsed.current = 0; setRecordState("idle"); setStatus("Audio and its unapproved transcription were removed from this form.");
  }

  async function startRecording() {
    setStatus("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setStatus("This browser cannot record audio. Upload an audio file or type a manual transcription instead."); return; }
    cancelled.current = false;
    const permissionCleanup = registerPrivateCleanup(() => {
      cancelled.current = true;
      for (const track of stream.current?.getTracks() ?? []) track.stop();
      stream.current = null; chunks.current = []; setRecordState("idle"); onMicrophoneActive(false);
      if (cleanup.current === permissionCleanup) cleanup.current = null;
    });
    cleanup.current = permissionCleanup;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (cancelled.current) { media.getTracks().forEach(track => track.stop()); return; }
      disownPrivateCleanup(permissionCleanup);
      stream.current = media;
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"].find(type => MediaRecorder.isTypeSupported(type));
      const active = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      recorder.current = active; chunks.current = []; elapsed.current = 0; segmentStarted.current = Date.now(); setDuration(0);
      cleanup.current = ownPrivateMedia(media, active, () => { cancelled.current = true; chunks.current = []; setRecordState("idle"); onMicrophoneActive(false); cleanup.current = null; });
      active.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
      active.onstop = () => {
        const parts = chunks.current;
        const fileType = active.mimeType.split(";")[0] || "audio/webm";
        const extension = fileType === "audio/ogg" ? "ogg" : "webm";
        const file = new File(parts, `voice-note-${new Date().toISOString().slice(0, 10)}.${extension}`, { type: fileType });
        chunks.current = []; stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
        if (!cancelled.current && file.size > 0 && file.size <= maxAudioSize) { onAudioFileChange(file); setRecordState("ready"); setStatus("Recording stopped. Play it back, delete it, or keep it as private case evidence."); }
        else if (!cancelled.current) { setRecordState("idle"); setStatus("The recording was empty or exceeded 10 MB. Try a shorter recording or upload a smaller audio file."); }
        if (cleanup.current) disownPrivateCleanup(cleanup.current);
        cleanup.current = null; recorder.current = null; onMicrophoneActive(false);
      };
      active.start(1000); setRecordState("recording"); onMicrophoneActive(true);
    } catch {
      disownPrivateCleanup(permissionCleanup); cleanup.current = null;
      stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; onMicrophoneActive(false);
      setRecordState("idle"); setStatus("Microphone access was denied or unavailable. You can upload an audio file or type a manual transcription instead.");
    }
  }

  function pauseRecording() {
    if (recorder.current?.state !== "recording") return;
    elapsed.current += Date.now() - segmentStarted.current;
    recorder.current.pause(); setRecordState("paused");
  }
  function resumeRecording() {
    if (recorder.current?.state !== "paused") return;
    segmentStarted.current = Date.now(); recorder.current.resume(); setRecordState("recording");
  }
  function stopRecording() {
    if (recorder.current?.state === "recording") elapsed.current += Date.now() - segmentStarted.current;
    if (recorder.current && recorder.current.state !== "inactive") { setRecordState("stopping"); recorder.current.stop(); }
    stream.current?.getTracks().forEach(track => track.stop());
  }

  async function transcribe() {
    if (!audioFile || !value.transcriptLanguage || !provider.locales.includes(value.transcriptLanguage) || !transcriptConsent) return;
    setBusy(true); setStatus("");
    const { controller, release } = startPrivateRequest();
    try {
      const body = new FormData(); body.set("audio", audioFile, audioFile.name); body.set("language", value.transcriptLanguage); body.set("consent", "yes");
      const response = await fetch("/api/survivor/report/transcribe", { method: "POST", body, cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) });
      const data = await response.json() as { transcript?: string; provider?: string; error?: string };
      if (!response.ok || !data.transcript) throw new Error(data.error || "Transcription failed. The audio remains available.");
      update({ transcript: data.transcript, transcriptionMethod: "provider", transcriptionProvider: data.provider ?? provider.provider ?? "Speech provider", transcriptApproved: false });
      setTranscriptionReview(false); setStatus("Transcript ready for your review. It has not been added to the report.");
    } catch (error) { if (!controller.signal.aborted) setStatus(error instanceof Error && error.name === "TimeoutError" ? "The network response took too long. Your audio was not added as text; try again or use a manual transcription." : error instanceof Error ? error.message : "Transcription failed. Original audio is unchanged."); }
    finally { finishPrivateRequest(controller, release); setTranscriptConsent(false); setBusy(false); }
  }

  async function translate() {
    if (!value.transcript.trim() || !translationTarget || !translationConsent) return;
    setBusy(true); setStatus("");
    const { controller, release } = startPrivateRequest();
    try {
      const response = await fetch("/api/survivor/report/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: value.transcript, target: translationTarget, consent: true }), cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]) });
      const data = await response.json() as { translation?: string; error?: string };
      if (!response.ok || !data.translation) throw new Error(data.error || "Translation failed. Original text is unchanged.");
      update({ translation: data.translation, translationLanguage: translationTarget, translationProvider: "Gemini", translationApproved: false });
      setTranslationReview(false); setStatus("Translation draft ready. Review and edit it before approving it for the report.");
    } catch (error) { if (!controller.signal.aborted) setStatus(error instanceof Error ? error.message : "Translation failed. Original text is unchanged."); }
    finally { finishPrivateRequest(controller, release); setTranslationConsent(false); setBusy(false); }
  }

  const selectedLanguageSupported = value.transcriptLanguage !== "" && provider.locales.includes(value.transcriptLanguage);
  return <section className="voice-panel" aria-labelledby="voice-heading">
    <div className="voice-heading"><div><p className="report-kicker">Optional audio</p><h3 id="voice-heading">Voice reporting</h3></div><span className="voice-private-note"><AudioLines size={17} aria-hidden />Audio is not sent for transcription unless you consent.</span></div>
    <p>Record a voice note or choose an existing audio file. Recording starts only after you press Start and stops when you press Stop or Quick Exit. Saving your report stores the original recording in private case storage.</p>
    <div className="voice-controls">
      {recordState === "idle" || recordState === "ready" ? <Button type="button" disabled={busy} onClick={() => void startRecording()}><Mic size={17} aria-hidden />{recordState === "ready" ? "Record another voice note" : "Start recording"}</Button> : <>
        <span className={`voice-indicator ${recordState}`} role="status" aria-live="polite"><span aria-hidden="true">{recordState === "paused" ? "Ⅱ" : "●"}</span>{recordState === "paused" ? "Paused" : recordState === "stopping" ? "Finishing recording" : "Recording"} · {durationText(duration)}</span>
        {recordState !== "stopping" && <><div className={`voice-wave ${recordState === "paused" ? "paused" : ""}`} aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} style={{ "--bar": `${18 + ((i * 17 + 23) % 48)}px` } as React.CSSProperties} />)}</div>
        {recordState === "recording" ? <Button type="button" variant="outline" onClick={pauseRecording}><Pause size={17} aria-hidden />Pause</Button> : <Button type="button" variant="outline" onClick={resumeRecording}><Play size={17} aria-hidden />Resume</Button>}
        <Button type="button" onClick={stopRecording}><Square size={16} aria-hidden />Stop</Button></>}
      </>}
      <label className="voice-file-picker"><span>Upload existing audio</span><input type="file" disabled={busy} accept="audio/webm,audio/ogg,audio/mpeg,audio/mp3,audio/mp4" onChange={event => { const file = event.target.files?.[0]; if (!file) return; if (!audioTypes.has(file.type) || file.size < 1 || file.size > maxAudioSize) { setStatus("Choose WEBM, OGG, MP3, or MP4 audio up to 10 MB."); event.target.value = ""; return; } onAudioFileChange(file); setRecordState("ready"); setStatus("Audio selected. Play it before continuing."); event.target.value = ""; }} /></label>
    </div>
    <p className="voice-duration">Recording time: <strong>{durationText(duration)}</strong> · Maximum 3 minutes per recording.</p>
    {audioFile && <div className="voice-playback"><div><Volume2 size={19} aria-hidden /><div><strong>{audioFile.name}</strong><small>{(audioFile.size / 1024 / 1024).toFixed(2)} MB</small></div></div>{previewUrl && <audio controls preload="metadata" src={previewUrl} aria-label={`Play ${audioFile.name}`} />}{audioFile.size > maxTranscriptionSize && <p role="note">This audio is larger than 3 MB, so it can be submitted as evidence but cannot be sent for transcription here.</p>}<Button type="button" variant="outline" disabled={busy} onClick={removeAudio}><Trash2 size={16} aria-hidden />Delete audio</Button></div>}
    {!provider.provider && <div className="voice-provider-note" role="status"><strong>Speech-to-text is not configured.</strong> Submit the original audio as private evidence or type a manual transcription. No transcription will be fabricated.</div>}
    <div className="voice-provider-note">Languages enabled for this provider: {provider.locales.length ? provider.locales.map(locale => speechLocaleLabels[locale]).join(", ") : "none (not configured)"}. Tigrinya and Afar are unsupported for speech-to-text here; use original audio or manual transcription.</div>
    <div className="voice-transcription">
      {provider.provider && <><h4>Speech-to-text</h4><p>Provider: {provider.provider} · processing location: {provider.location}. Audio leaves this application only after you check the consent box and choose Transcribe.</p>
        {value.transcriptLanguage && !selectedLanguageSupported && <p className="voice-provider-note" role="note">Transcription is unsupported for {speechLocaleLabels[value.transcriptLanguage]} by this configured provider. You can submit the original audio or enter and approve a manual transcription.</p>}
        <label className="report-consent"><input type="checkbox" checked={transcriptConsent} onChange={event => setTranscriptConsent(event.target.checked)} />I consent to send this audio to {provider.provider}{provider.location ? ` (${provider.location})` : ""} for speech-to-text processing. This is optional; the original audio remains available if I decline.</label>
        <Button type="button" disabled={busy || !audioFile || audioFile.size > maxTranscriptionSize || !selectedLanguageSupported || !transcriptConsent} onClick={() => void transcribe()}>{busy ? "Transcribing…" : "Transcribe audio"}</Button>
      </>}
      <label>Spoken or written language<select value={value.transcriptLanguage} onChange={event => update({ transcriptLanguage: event.target.value as SpeechLocale | "", transcriptApproved: false, translation: "", translationApproved: false, translationLanguage: "" })}>{languages.map(locale => <option key={locale} value={locale}>{speechLocaleLabels[locale]}{provider.provider ? provider.locales.includes(locale) ? " · supported" : " · unsupported for speech-to-text" : " · manual"}</option>)}</select></label>
      <label>Editable transcription<textarea disabled={busy} rows={5} maxLength={10000} value={value.transcript} onChange={event => { update({ transcript: event.target.value, transcriptionMethod: "manual", transcriptionProvider: "", transcriptApproved: false, translation: "", translationApproved: false }); setTranscriptionReview(false); setTranslationReview(false); setTranslationConsent(false); }} placeholder="Type the words here if transcription is unavailable or incorrect." /></label>
      {value.transcript.trim() && <><label className="report-consent"><input type="checkbox" checked={transcriptionReview} onChange={event => setTranscriptionReview(event.target.checked)} />I reviewed the full transcription, corrected errors, and approve this text for my case.</label><Button type="button" variant={value.transcriptApproved ? "outline" : "primary"} disabled={!transcriptionReview} onClick={() => { update({ transcriptApproved: true }); setStatus("Transcription approved. It will be saved separately with your case when you save or submit."); }}>{value.transcriptApproved ? "Transcription approved" : "Approve transcription"}</Button></>}
      <div className="voice-translation"><h4>Optional text translation</h4><p>Translation sends the transcription text to Gemini only after separate consent. It is a machine-generated draft; review it carefully. Your original language text is preserved.</p><label>Translate into<select value={translationTarget} onChange={event => { const target = event.target.value as SpeechLocale | ""; setTranslationTarget(target); update({ translationLanguage: target, translation: "", translationApproved: false }); setTranslationReview(false); }}><option value="">Choose a language</option>{languages.filter(locale => locale !== value.transcriptLanguage).map(locale => <option key={locale} value={locale}>{speechLocaleLabels[locale]}</option>)}</select></label><label className="report-consent"><input type="checkbox" checked={translationConsent} onChange={event => setTranslationConsent(event.target.checked)} disabled={!provider.translationConfigured} />I consent to send my transcription text to Gemini for translation. This is separate from audio transcription.</label><Button type="button" variant="outline" disabled={!provider.translationConfigured || busy || !value.transcript.trim() || !translationTarget || !translationConsent} onClick={() => void translate()}>{busy ? "Processing…" : "Translate text"}</Button>{!provider.translationConfigured && <p>Text translation is not configured. You can keep the original or enter a translation manually.</p>}
        <label>Editable translation or manual translation<textarea disabled={busy} rows={4} maxLength={10000} value={value.translation} onChange={event => { update({ translation: event.target.value, translationProvider: "", translationApproved: false }); setTranslationReview(false); }} placeholder="You may enter a translation yourself when no provider is configured." /></label>
        {value.translation.trim() && <><label className="report-consent"><input type="checkbox" checked={translationReview} onChange={event => setTranslationReview(event.target.checked)} />I reviewed this translation and approve it for my case.</label><Button type="button" variant={value.translationApproved ? "outline" : "primary"} disabled={!translationReview || !value.translationLanguage} onClick={() => { update({ translationApproved: true }); setStatus("Translation approved. It will be saved separately with your case when you save or submit."); }}>{value.translationApproved ? "Translation approved" : "Approve translation"}</Button></>}
      </div>
    </div>
    {status && <p className="voice-status" role="status" aria-live="polite">{status}</p>}
    {value.transcriptApproved && <p className="voice-approved"><strong>Approved transcription:</strong> It will be included with your report. Review it again in the final step.</p>}
    {value.translationApproved && value.translationLanguage && <p className="voice-approved"><strong>Approved translation:</strong> {speechLocaleLabels[value.translationLanguage]} text will be included with your report.</p>}
  </section>;
}


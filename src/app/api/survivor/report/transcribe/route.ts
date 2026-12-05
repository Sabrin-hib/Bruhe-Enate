import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";
import { getSpeechProvider, isSpeechLocale } from "@/lib/speech/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxBytes = 3 * 1024 * 1024;
const allowedAudio = new Set(["audio/webm", "audio/ogg", "audio/mpeg", "audio/mp3", "audio/mp4"]);
const json = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store, private" } });

export async function POST(request: Request) {
  await requireWorkspace("user");
  const provider = getSpeechProvider();
  if (!provider) return json("Speech transcription is not configured. You can submit the original audio or enter text manually.", 503);

  let form: FormData;
  try { form = await request.formData(); }
  catch { return json("The audio upload could not be read. Check your connection and retry.", 400); }
  if (form.get("consent") !== "yes") return json("Confirm consent before sending audio to the external speech provider.", 400);
  const locale = form.get("language");
  if (!isSpeechLocale(locale) || !provider.supports(locale)) return json("Transcription is not supported for this language by the configured provider. You can submit the original audio or enter text manually.", 422);
  const file = form.get("audio");
  if (!(file instanceof File) || !allowedAudio.has(file.type) || file.size < 1 || file.size > maxBytes) return json("Choose a supported audio file up to 3 MB for transcription. The original report upload can be up to 10 MB.", 413);

  try {
    const transcript = await provider.transcribe(new Uint8Array(await file.arrayBuffer()), file.type, locale, request.signal);
    return NextResponse.json({ transcript, provider: provider.displayName, language: locale }, { headers: { "Cache-Control": "no-store, private" } });
  } catch (error) {
    const message = error instanceof Error && error.message.startsWith("No speech") ? error.message : "Transcription failed. Your audio has not been added as text. Try again, submit the original audio, or enter text manually.";
    return json(message, 502);
  }
}

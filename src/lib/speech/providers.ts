import "server-only";
import { createSign } from "node:crypto";
import { speechLocaleLabels, type SpeechLocale } from "./languages";
export { speechLocaleLabels } from "./languages";
export type { SpeechLocale } from "./languages";

export interface SpeechProvider {
  id: string;
  displayName: string;
  location: string;
  supports(locale: SpeechLocale): boolean;
  transcribe(audio: Uint8Array, mimeType: string, locale: SpeechLocale, signal?: AbortSignal): Promise<string>;
}

const localeCodes: Partial<Record<SpeechLocale, string>> = { en: "en-US", am: "am-ET", om: "om-ET", so: "so-SO" };
const speechModels: Partial<Record<SpeechLocale, string>> = { en: "chirp_2", am: "chirp", om: "chirp_2", so: "chirp" };
const verifiedLocations = new Set(["us-central1", "europe-west4", "asia-southeast1"]);
const tokenUrl = "https://oauth2.googleapis.com/token";

function getGoogleCredentials() {
  const project = process.env.GOOGLE_CLOUD_SPEECH_PROJECT;
  const location = process.env.GOOGLE_CLOUD_SPEECH_LOCATION;
  const raw = process.env.GOOGLE_CLOUD_SPEECH_SERVICE_ACCOUNT;
  if (!project || !location || !raw) return null;
  try {
    const account = JSON.parse(raw) as { client_email?: string; private_key?: string; token_uri?: string };
    if (!account.client_email || !account.private_key || account.token_uri && account.token_uri !== tokenUrl) return null;
    return { project, location, account };
  } catch { return null; }
}

function b64url(value: string) { return Buffer.from(value).toString("base64url"); }

async function accessToken(email: string, privateKey: string, signal?: AbortSignal) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({ iss: email, scope: "https://www.googleapis.com/auth/cloud-platform", aud: tokenUrl, iat: now, exp: now + 3600 }))}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url");
  const response = await fetch(tokenUrl, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
    cache: "no-store", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Speech provider authentication failed");
  const data = await response.json() as { access_token?: string };
  if (!data.access_token) throw new Error("Speech provider authentication failed");
  return data.access_token;
}

const googleCloudSpeech: SpeechProvider = {
  id: "google-cloud-speech-v2",
  displayName: "Google Cloud Speech-to-Text",
  get location() { return process.env.GOOGLE_CLOUD_SPEECH_LOCATION ?? "not configured"; },
  supports(locale) { const config = getGoogleCredentials(); return Boolean(config && verifiedLocations.has(config.location) && localeCodes[locale] && speechModels[locale]); },
  async transcribe(audio, mimeType, locale, signal) {
    const config = getGoogleCredentials();
    const languageCode = localeCodes[locale];
    const model = speechModels[locale];
    if (!config || !this.supports(locale) || !languageCode || !model) throw new Error("This spoken language is not supported by the configured provider.");
    const token = await accessToken(config.account.client_email!, config.account.private_key!, signal);
    const endpoint = `https://${config.location}-speech.googleapis.com/v2/projects/${encodeURIComponent(config.project)}/locations/${encodeURIComponent(config.location)}/recognizers/_:recognize`;
    const response = await fetch(endpoint, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        recognizer: `projects/${config.project}/locations/${config.location}/recognizers/_`,
        config: { autoDecodingConfig: {}, languageCodes: [languageCode], model, features: { enableAutomaticPunctuation: true } },
        content: Buffer.from(audio).toString("base64"),
      }),
      cache: "no-store", signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(35000)]) : AbortSignal.timeout(35000),
    });
    if (!response.ok) throw new Error(response.status === 429 ? "The speech provider is busy. Try again later." : "The speech provider could not process this audio.");
    const result = await response.json() as { results?: { alternatives?: { transcript?: string }[] }[] };
    const transcript = result.results?.flatMap(item => item.alternatives ?? []).map(item => item.transcript ?? "").join(" ").trim();
    if (!transcript) throw new Error("No speech was recognized. You can try again or enter the words yourself.");
    return transcript.slice(0, 10000);
  },
};

const registry: Record<string, SpeechProvider> = { "google-cloud-speech-v2": googleCloudSpeech };

export function getSpeechProvider() {
  const provider = registry[process.env.SPEECH_PROVIDER ?? "google-cloud-speech-v2"];
  return provider && (process.env.SPEECH_PROVIDER ?? "google-cloud-speech-v2") === provider.id && provider.supports("en") ? provider : null;
}

export function getSpeechCapabilities() {
  const provider = getSpeechProvider();
  const locales = (Object.keys(speechLocaleLabels) as SpeechLocale[]).filter(locale => provider?.supports(locale) ?? false);
  return { provider: provider?.displayName ?? null, location: provider?.location ?? null, locales };
}

export function isSpeechLocale(value: unknown): value is SpeechLocale {
  return typeof value === "string" && Object.hasOwn(speechLocaleLabels, value);
}

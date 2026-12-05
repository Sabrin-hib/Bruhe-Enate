import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const targets: Record<string, string> = { en: "English", am: "Amharic", ti: "Tigrinya", om: "Afaan Oromo", aa: "Afar", so: "Somali" };
const json = (message: string, status: number) => NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store, private" } });

export async function POST(request: Request) {
  await requireWorkspace("user");
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model || !/^[a-zA-Z0-9._-]+$/.test(model)) return json("Translation is not configured. You can keep the original text or ask a trusted person for help.", 503);
  let body: { text?: unknown; target?: unknown; consent?: unknown };
  try { body = await request.json(); } catch { return json("The translation request could not be read.", 400); }
  if (body.consent !== true) return json("Confirm consent before sending text to the translation provider.", 400);
  if (typeof body.text !== "string" || !body.text.trim() || body.text.length > 10000 || typeof body.target !== "string" || !targets[body.target]) return json("Choose a translation language and check the text length.", 400);

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `Translate the supplied text into ${targets[body.target]}. Preserve its meaning, uncertainty, names, and first-person voice. Do not add advice, explanations, or facts. Output only the translation.` }] },
        contents: [{ parts: [{ text: body.text.trim() }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 4096 },
      }),
      cache: "no-store", signal: AbortSignal.any([request.signal, AbortSignal.timeout(25000)]),
    });
    if (!response.ok) return json("Translation failed. Your original text is unchanged and no translation was added.", 502);
    const data = await response.json();
    const parts = data.candidates?.[0]?.content?.parts as { text?: string; thought?: boolean }[] | undefined;
    const translation = parts?.filter(part => !part.thought).map(part => part.text ?? "").join("").trim();
    if (!translation) return json("No translation was returned. Your original text is unchanged.", 502);
    return NextResponse.json({ translation: translation.slice(0, 10000), target: body.target }, { headers: { "Cache-Control": "no-store, private" } });
  } catch {
    return json("The translation service could not be reached. Your original text is unchanged.", 502);
  }
}

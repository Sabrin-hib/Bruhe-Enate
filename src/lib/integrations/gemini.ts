import "server-only";

export async function generateWorkshopDraft() {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!key || !model || !/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("Gemini configuration incomplete");
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: "Draft three short activities for an adult women's digital literacy workshop in Ethiopia. Focus on basic device skills and confidence. Avoid requesting personal information or collecting participant stories. This is an editorial draft." }] }],
      generationConfig: { maxOutputTokens: 512 },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Gemini request failed");
  const data = await response.json();
  const parts = data.candidates?.[0]?.content?.parts as { text?: string; thought?: boolean }[] | undefined;
  const text = parts?.filter(part => !part.thought).map(part => part.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned no draft");
  return text;
}

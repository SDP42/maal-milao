export const MODELS = (process.env.GEMINI_MODELS ?? "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview").split(",").map((m) => m.trim());

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/** Asks for JSON in a fixed shape. Tries the next model when one fails or `check` rejects the reply. */
export async function askJson<T>(name: string, parts: Part[], schema: object, check: (value: unknown) => T | null, timeout = 25_000, models = MODELS): Promise<{ value: T; model: string; ms: number } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  for (const model of models) {
    const start = Date.now();
    try {
      const reply = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", responseSchema: schema } }),
        signal: AbortSignal.timeout(timeout),
      });
      if (!reply.ok) {
        console.error(name, model, reply.status, (await reply.text()).slice(0, 300));
        continue;
      }
      const body = await reply.json();
      const out: { text?: string; thought?: boolean }[] = body.candidates?.[0]?.content?.parts ?? [];
      const value = check(JSON.parse(out.filter((p) => !p.thought).map((p) => p.text ?? "").join("")));
      if (value !== null) return { value, model, ms: Date.now() - start };
      console.error(name, model, "reply did not fit");
    } catch (error) {
      console.error(name, model, error);
    }
  }
  return null;
}

/** Only writes down what it hears. Its free limit is its own, so it helps when the others are used up. */
export async function writeDown(type: string, data: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const reply = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-transcribe:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: type, data } }] }] }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!reply.ok) { console.error("listen transcribe", reply.status, (await reply.text()).slice(0, 200)); return null; }
    const out: { text?: string; thought?: boolean }[] = (await reply.json()).candidates?.[0]?.content?.parts ?? [];
    const text = out.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
    return text && text.length <= 600 && /\p{L}|\d/u.test(text) ? text : null;
  } catch (error) { console.error("listen transcribe", error); return null; }
}
const VOICES = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];
/** Speaks a sentence and returns a WAV file. It finds the language by itself. */
export async function sayAloud(text: string): Promise<Uint8Array<ArrayBuffer> | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  for (const model of VOICES) {
    try {
      const reply = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } } }),
        signal: AbortSignal.timeout(12_000),
      });
      if (!reply.ok) { console.error("speak", model, reply.status, (await reply.text()).slice(0, 200)); continue; }
      const sound = (await reply.json()).candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (typeof sound?.data === "string" && /wav/.test(sound.mimeType)) return new Uint8Array(Buffer.from(sound.data, "base64"));
    } catch (error) { console.error("speak", model, error); }
  }
  return null;
}

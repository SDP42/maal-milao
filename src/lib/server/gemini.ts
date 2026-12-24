const MODELS = (process.env.GEMINI_MODELS ?? "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview").split(",").map((m) => m.trim());

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

/** Asks for JSON in a fixed shape. Tries the next model when one fails or `check` rejects the reply. */
export async function askJson<T>(name: string, parts: Part[], schema: object, check: (value: unknown) => T | null, timeout = 25_000): Promise<{ value: T; model: string; ms: number } | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  for (const model of MODELS) {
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

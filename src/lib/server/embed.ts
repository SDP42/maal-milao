export type Task = "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT";
export const EMBED_MODEL = "gemini-embedding-001";
export const DIMS = 768;

/** Meaning of each text as unit-length numbers. Throws when the service refuses. */
export async function embed(texts: string[], task: Task, wait = 8_000): Promise<number[][]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("no key");
  const reply = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${EMBED_MODEL}:batchEmbedContents`, {
    method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(wait),
    body: JSON.stringify({ requests: texts.map((text) => ({ model: `models/${EMBED_MODEL}`, content: { parts: [{ text }] }, taskType: task, outputDimensionality: DIMS })) }),
  });
  if (!reply.ok) throw new Error(`embed ${reply.status} ${(await reply.text()).slice(0, 160)}`);
  const { embeddings } = (await reply.json()) as { embeddings: { values: number[] }[] };
  return embeddings.map(({ values }) => { const long = Math.hypot(...values); return values.map((v) => v / long); });
}

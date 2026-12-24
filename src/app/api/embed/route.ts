import { z } from "zod";
import { fail, tooMany } from "@/lib/server/limit";

const Body = z.object({ texts: z.array(z.string().min(1).max(400)).min(1).max(60), task: z.enum(["RETRIEVAL_QUERY", "RETRIEVAL_DOCUMENT"]) });

/** Turns short notes into vectors, so "kharab" also finds "phata hua". */
export async function POST(request: Request) {
  if (tooMany(request, "embed", 20)) return fail("Too many requests.", 429);
  const body = Body.safeParse(await request.json().catch(() => null));
  const key = process.env.GEMINI_API_KEY;
  if (!body.success) return fail("Nothing to search.", 400);
  if (!key) return fail("Search is not set up.", 503);
  try {
    const reply = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents", {
      method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({ requests: body.data.texts.map((text) => ({ model: "models/gemini-embedding-001", content: { parts: [{ text }] }, taskType: body.data.task, outputDimensionality: 768 })) }),
    });
    if (!reply.ok) { console.error("embed", reply.status, (await reply.text()).slice(0, 200)); return fail("Search failed.", 502); }
    const { embeddings } = (await reply.json()) as { embeddings: { values: number[] }[] };
    return Response.json({ vectors: embeddings.map((e) => e.values) });
  } catch (error) { console.error("embed", error); return fail("Search is slow.", 504); }
}

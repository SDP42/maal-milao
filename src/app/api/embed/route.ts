import { z } from "zod";
import { embed } from "@/lib/server/embed";
import { fail, tooMany } from "@/lib/server/limit";

const Body = z.object({ texts: z.array(z.string().min(1).max(400)).min(1).max(60), task: z.enum(["RETRIEVAL_QUERY", "RETRIEVAL_DOCUMENT"]) });

/** Turns short notes into vectors, so "kharab" also finds "phata hua". */
export async function POST(request: Request) {
  if (tooMany(request, "embed", 20)) return fail("Too many requests.", 429);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Nothing to search.", 400);
  try { return Response.json({ vectors: await embed(body.data.texts, body.data.task) }); } catch (error) { console.error("embed", error); return fail("Search failed.", 502); }
}

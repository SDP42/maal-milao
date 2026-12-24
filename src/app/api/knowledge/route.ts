import { z } from "zod";
import { findGuide } from "@/lib/server/knowledge";
import { fail, tooMany } from "@/lib/server/limit";

const Body = z.object({ question: z.string().trim().min(2).max(200) });
/** Which guide entry answers this question, or none. The words spoken come from the entry itself. */
export async function POST(request: Request) {
  if (tooMany(request, "knowledge", 20)) return fail("Thoda rukiye.", 429);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Sawaal nahi mila.", 400);
  try { return Response.json({ hit: await findGuide(body.data.question) }); } catch (error) { console.error("knowledge", error); return fail("Abhi nahi dekh paayi.", 502); }
}

import { z } from "zod";
import { addFeedback, feedbackIsSaved, listFeedback } from "@/lib/server/feedback";
import { fail, tooMany } from "@/lib/server/limit";
import { KINDS, shopCode } from "@/lib/shop/feedback";

const New = z.object({ code: z.string().regex(/^[0-9a-f]{20}$/), text: z.string().trim().min(2).max(300), kind: z.enum(KINDS), item: z.string().max(80).nullable() });

export async function POST(request: Request) {
  if (tooMany(request, "feedback", 5)) return fail("Thoda rukiye, phir bhejiye.", 429);
  const body = New.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Baat samajh nahi aayi. Phir se bhejiye.", 400);
  const { code, ...entry } = body.data;
  // Long digit runs may be phone or account numbers, so they are not stored.
  const clean = entry.text.replace(/\d(?:[\s-]?\d){6,}/g, "[number hataya]");
  try {
    await addFeedback(code, { ...entry, text: clean });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("feedback", error);
    return fail("Abhi save nahi hua. Phir se bhejiye.", 502);
  }
}

/** Only the phone holding the private shop key can read that shop's feedback. */
export async function GET(request: Request) {
  if (tooMany(request, "feedback-read", 60)) return fail("Thoda rukiye.", 429);
  const key = request.headers.get("x-shop-key");
  if (!key || key.length < 40 || key.length > 100) return fail("Shop key is missing.", 401);
  try {
    return Response.json({ feedback: await listFeedback(await shopCode(key)), saved: feedbackIsSaved() });
  } catch (error) {
    console.error("feedback", error);
    return fail("Could not load feedback.", 502);
  }
}

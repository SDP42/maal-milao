import { z } from "zod";
import { eraseFeedback } from "@/lib/server/feedback";
import { addPost, erasePosts, listPosts } from "@/lib/server/inbox";
import { fail, tooMany } from "@/lib/server/limit";
import { shopCode } from "@/lib/shop/feedback";
import { CustomerOrder, HelperCount, SlipReply } from "@/lib/shop/inbox";

const code = z.string().regex(/^[0-9a-f]{20}$/);
const New = z.discriminatedUnion("kind", [z.object({ kind: z.literal("count"), code, body: HelperCount }), z.object({ kind: z.literal("slip"), code, body: SlipReply }), z.object({ kind: z.literal("order"), code, body: CustomerOrder })]);

export async function POST(request: Request) {
  if (tooMany(request, "inbox", 8)) return fail("Thoda rukiye, phir bhejiye.", 429);
  const post = New.safeParse(await request.json().catch(() => null));
  if (!post.success) return fail("Yeh poora nahi hai. Phir se dekhiye.", 400);
  try {
    await addPost(post.data.code, post.data.body);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("inbox", error);
    return fail("Abhi nahi gaya. Phir se bhejiye.", 502);
  }
}

/** Only the owner's phone holds the key that opens these boxes. */
export async function GET(request: Request) {
  if (tooMany(request, "inbox-read", 60)) return fail("Thoda rukiye.", 429);
  const key = request.headers.get("x-shop-key");
  if (!key || key.length < 40 || key.length > 100) return fail("Shop key is missing.", 401);
  try {
    const [counts, replies, orders] = await Promise.all([listPosts(await shopCode(key, "count")), listPosts(await shopCode(key, "slip")), listPosts(await shopCode(key))]);
    return Response.json({ counts: counts.filter((p) => HelperCount.safeParse(p.body).success), replies: replies.filter((p) => SlipReply.safeParse(p.body).success), orders: orders.filter((p) => CustomerOrder.safeParse(p.body).success) });
  } catch (error) {
    console.error("inbox", error);
    return fail("Could not load the inbox.", 502);
  }
}

/** Erases everything others sent to this shop. Only the phone with the private key can ask. */
export async function DELETE(request: Request) {
  if (tooMany(request, "inbox-erase", 5)) return fail("Thoda rukiye.", 429);
  const key = request.headers.get("x-shop-key");
  if (!key || key.length < 40 || key.length > 100) return fail("Shop key is missing.", 401);
  try {
    const codes = await Promise.all([shopCode(key), shopCode(key, "count"), shopCode(key, "slip")]);
    await Promise.all([eraseFeedback(codes), erasePosts(codes)]);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("erase", error);
    return fail("Could not erase.", 502);
  }
}

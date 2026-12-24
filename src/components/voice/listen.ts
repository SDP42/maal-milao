import type { LangId } from "@/lib/i18n/langs";
import { getBook } from "@/lib/shop/book";

export interface Heard { /** Hindi, Hinglish or English, for our parser. */ text: string; /** The words as they were said. */ heard: string }

/** Sends one clip and returns its words. Throws a message that can be shown. */
export async function listenFull(clip: Blob, lang: LangId): Promise<Heard> {
  const form = new FormData();
  form.append("audio", clip);
  form.append("lang", lang);
  // The shop's own item names help the speech model spell them.
  const own = getBook().own;
  if (own) form.append("terms", JSON.stringify(own.products.slice(0, 50).map((p) => p.name)));
  let reply: Response;
  try { reply = await fetch("/api/listen", { method: "POST", body: form }); } catch { throw new Error("Internet nahi mila. Neeche type kijiye."); }
  const body = (await reply.json().catch(() => ({}))) as Partial<Heard> & { error?: string };
  if (!reply.ok) throw new Error(body.error ?? "Awaaz nahi pahunchi. Neeche type kijiye.");
  if (!body.text?.trim()) throw new Error("Awaaz nahi aayi. Phir se boliye.");
  return { text: body.text, heard: body.heard ?? body.text };
}
export const listen = async (clip: Blob, lang: LangId = "hinglish") => (await listenFull(clip, lang)).text;

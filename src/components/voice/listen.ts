import { prefsNow } from "@/components/app/prefs";
import { hearHere, isFair, isSure, knows, markHere, offerEars } from "@/lib/speech/device";
import { follow, heardIn } from "@/components/app/follow";
import { forRules } from "@/lib/i18n/hindi";
import type { LangId } from "@/lib/i18n/langs";
import { getBook } from "@/lib/shop/book";

export interface Heard { /** Hindi, Hinglish or English, for our parser. */ text: string; /** The words as they were said. */ heard: string; /** True when no sound left the device. */ here?: boolean; /** Heard here without internet, and not clearly. It may be read back, never written by itself. */ unsure?: boolean; /** The language the service believes was spoken. */ lang?: LangId }

/** Sends one clip and returns its words. Throws a message that can be shown. */
export async function listenFull(clip: Blob, lang: LangId): Promise<Heard> {
  // Our own model knows Hindi and Hinglish. When it is sure, nothing is sent anywhere.
  const mine = knows(lang) && prefsNow().here ? await hearHere(clip) : null;
  markHere(!!mine && isSure(mine));
  if (mine && isSure(mine)) return { text: mine.text, heard: mine.text, here: true };
  try { return await listenOnline(clip, lang); } catch (e) {
    // Without internet a fair line is used with care. A guess is asked for again.
    if (mine && isFair(mine)) { markHere(true); return { text: mine.text, heard: mine.text, here: true, unsure: true }; }
    if (mine) throw new Error("Saaf nahi suna. Zara paas se phir boliye.");
    if (knows(lang)) offerEars();
    throw e;
  }
}
async function listenOnline(clip: Blob, lang: LangId): Promise<Heard> {
  const form = new FormData();
  form.append("audio", clip);
  form.append("lang", lang);
  if (prefsNow().follow) form.append("follow", "1");
  // The shop's own item names help the speech model spell them.
  const own = getBook().own;
  if (own) form.append("terms", JSON.stringify(own.products.slice(0, 50).map((p) => p.name)));
  let reply: Response;
  try { reply = await fetch("/api/listen", { method: "POST", body: form }); } catch { throw new Error("Internet nahi mila. Neeche type kijiye."); }
  const body = (await reply.json().catch(() => ({}))) as Partial<Heard> & { error?: string };
  if (!reply.ok) throw new Error(body.error ?? "Awaaz nahi pahunchi. Neeche type kijiye.");
  if (!body.text?.trim()) throw new Error("Awaaz nahi aayi. Phir se boliye.");
  const heard = body.heard ?? body.text;
  return { text: forRules(body.text, heard, body.lang), heard, lang: body.lang };
}
/** For a microphone pressed on purpose: the words are meant for the app, so it turns to their language at once. */
export async function listen(clip: Blob, lang: LangId = "hinglish") {
  const got = await listenFull(clip, lang);
  follow(heardIn(got.heard, got.lang));
  return got.text;
}

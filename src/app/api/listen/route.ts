import { z } from "zod";
import { PRODUCTS } from "@/lib/shop/sample";
import { isHindi, spokenIn } from "@/lib/i18n/follow";
import { isLang, LANGS, type LangId } from "@/lib/i18n/langs";
import { askJson, MODELS, writeDown } from "@/lib/server/gemini";
import { fail, tooMany } from "@/lib/server/limit";
import { noteRefusal, resting } from "@/lib/server/sarvam";

const Terms = z.array(z.string().min(1).max(60)).max(50);
const KEYTERMS = PRODUCTS.flatMap((p) => [p.name, p.aliases[0]]).slice(0, 50);

const Heard = z.object({ heard: z.string().max(600), text: z.string().max(600), lang: z.string().optional() });
const HINDI = ["hinglish", "hi-IN", "en-IN"];
const isPlain = (l: string) => HINDI.includes(l);
/** Without this, short sentences in Gujarati, Marathi or Punjabi were written down as Hindi. */
const TELL = `India's languages share many words, so first decide which language this is from its small words and verb endings, by sound: Gujarati has "કેટલું, થયું, છે, મને કહો"; Marathi "किती, झाली, आहे, मला सांगा"; Punjabi "ਕਿੰਨੀ, ਹੋਈ, ਵਿੱਚ, ਮੈਨੂੰ ਦੱਸੋ"; Bengali "কত, হয়েছে, আমাকে বলো"; Odia "କେତେ, ହେଲା, ମୋତେ କୁହନ୍ତୁ"; Assamese "কিমান, হ'ল, মোক"; Nepali "कति, भयो, छ"; Hindi "कितनी, हुई, में, मुझे बताओ". Do not turn another language into Hindi.`;
/** A second pair of ears, for when Sarvam cannot be reached or has no credit left. */
async function hearElsewhere(audio: File, type: string, lang: LangId, terms: string[], follow: boolean) {
  const name = LANGS.find((l) => l[0] === lang)?.[2] ?? "Hinglish";
  const plain = ["Hinglish", "Hindi", "English"].includes(name);
  const inEnglish = "a faithful English translation that keeps who gave and who took";
  const goods = `Write quantities as they were said. Names of goods that may occur: ${terms.join(", ")}. Add nothing and guess nothing. If nobody speaks, return empty strings.`;
  const task = follow
    ? `Listen to one sentence from someone in an Indian shop. ${TELL}${plain ? "" : ` Only when the sentence itself does not tell, it is ${name}.`} "lang": its code, one of ${LANGS.slice(1).map((l) => `${l[0]} ${l[2]}`).join(", ")}. Hindi mixed with English is hi-IN. "heard": the exact words, in that language's own letters. "text": the same as heard for Hindi or English, otherwise ${inEnglish}. ${goods}`
    : `Write down exactly what the shopkeeper says in this recording. The language is ${name}, mixed with English shop words. "heard": the words as spoken, in the usual letters of ${name === "Hinglish" ? "Hindi" : name}. "text": ${plain ? "the same as heard" : inEnglish}. ${goods}`;
  const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
  const from = (models: string[]) => askJson("listen", [
    { text: task },
    { inlineData: { mimeType: type, data } },
  ], { type: "OBJECT", properties: { lang: { type: "STRING" }, heard: { type: "STRING" }, text: { type: "STRING" } }, propertyOrdering: [...(follow ? ["lang"] : []), "heard", "text"], required: ["heard", "text", ...(follow ? ["lang"] : [])] }, (v) => {
    const h = Heard.safeParse(v).data;
    // Now and then the words come back as broken signs. The other model then tries.
    return h && (!h.text.trim() || /\p{L}|\d/u.test(h.heard)) ? h : null;
  }, 8_000, models);
  // One model understands and translates. The other only writes down the exact words, in their own letters.
  // The first sometimes turns Marathi or Gujarati into Hindi on its way, so the exact words have the last say on the language.
  const exact = writeDown(type, data);
  const first = (await from(MODELS.slice(0, 1)))?.value;
  if (first && !(follow && isPlain(first.lang ?? lang))) return isPlain(first.lang ?? lang) ? { ...first, text: first.heard } : first;
  const soon = <V,>(p: Promise<V>) => Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), 2_500))]);
  const words = first ? await soon(exact) : await exact;
  if (first && !words) {
    // Its limit for this minute is used up. Another model listens, and is believed only when its words show the language too.
    const other = (await soon(from(MODELS.slice(1, 2))))?.value;
    const shown = other && spokenIn(other.heard);
    if (other && shown && !isHindi(shown) && shown !== "en-IN") return { ...other, lang: shown };
  }
  const tongue = words && spokenIn(words);
  if (words && first) return tongue && !isHindi(tongue) && tongue !== "en-IN" ? { heard: words, text: words, lang: tongue } : { ...first, text: first.heard };
  if (first) return { ...first, text: first.heard };
  if (words) return { heard: words, text: words, ...(tongue && tongue !== "hinglish" ? { lang: tongue } : {}) };
  const later = (await from(MODELS.slice(1)))?.value;
  return later && isPlain(later.lang ?? lang) ? { ...later, text: later.heard } : later ?? null;
}

export async function POST(request: Request) {
  if (tooMany(request, "listen", 40)) return fail("Thoda rukiye, phir boliye.", 429);
  const key = process.env.SARVAM_API_KEY;

  const form0 = await request.formData();
  const audio = form0.get("audio");
  if (!(audio instanceof File) || audio.size < 800) return fail("Awaaz nahi aayi. Phir se boliye.", 400);
  if (audio.size > 4_000_000) return fail("Recording is too long. Keep it under 30 seconds.", 413);

  let terms = KEYTERMS;
  try { terms = Terms.parse(JSON.parse(String(form0.get("terms")))); } catch { /* the sample shop's names */ }
  const asked = form0.get("lang");
  const lang = isLang(asked) ? asked : "hinglish";
  const follow = form0.get("follow") === "1";
  const type = audio.type.split(";")[0] || "audio/webm";
  const clip = new Blob([await audio.arrayBuffer()], { type });
  if (!key || resting()) { const other = await hearElsewhere(audio, type, lang, terms, follow); return other ? Response.json(other) : fail("Voice is not set up. Please type the count.", 503); }
  const hear = async (mode: "codemix" | "transcribe" | "translate", language: string) => {
    const form = new FormData();
    form.append("file", clip, `voice.${type.split("/")[1]}`);
    form.append("model", "saaras:v4");
    form.append("mode", mode);
    form.append("language_code", language);
    form.append("keyterms", JSON.stringify(terms.length ? terms : KEYTERMS));
    const reply = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(15_000) });
    if (!reply.ok) noteRefusal(reply.status);
    if (!reply.ok) throw new Error(`${mode} ${reply.status} ${(await reply.text()).slice(0, 200)}`);
    const got = (await reply.json()) as { transcript?: string; language_code?: string | null; language_probability?: number | null };
    return { text: got.transcript ?? "", lang: isLang(got.language_code) && (got.language_probability ?? 0) >= 0.7 ? got.language_code : null };
  };

  try {
    // Hindi, Hinglish and English go straight to our parser. Other languages are also turned into English for it,
    // while the owner still sees their own words.
    let tongue: string = lang === "hinglish" ? "hi-IN" : lang;
    if (follow) {
      const first = await hear("codemix", "unknown");
      if (first.lang) tongue = first.lang;
      if (first.lang && HINDI.includes(tongue)) return Response.json({ text: first.text, heard: first.text, lang: tongue });
    }
    if (HINDI.includes(tongue)) {
      const { text } = await hear("codemix", tongue);
      return Response.json({ text, heard: text, lang: tongue });
    }
    const [heard, text] = await Promise.all([hear("transcribe", tongue), hear("translate", tongue)]);
    return Response.json({ text: text.text, heard: heard.text, lang: tongue });
  } catch (error) {
    console.error("listen", error);
    const other = await hearElsewhere(audio, type, lang, terms, follow);
    if (other) return Response.json(other);
    return fail("Could not hear that. Please try again or type it.", 502);
  }
}

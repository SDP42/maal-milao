import { z } from "zod";
import { PRODUCTS } from "@/lib/shop/sample";
import { isLang, LANGS, type LangId } from "@/lib/i18n/langs";
import { askJson } from "@/lib/server/gemini";
import { fail, tooMany } from "@/lib/server/limit";
import { noteRefusal, resting } from "@/lib/server/sarvam";

const Terms = z.array(z.string().min(1).max(60)).max(50);
const KEYTERMS = PRODUCTS.flatMap((p) => [p.name, p.aliases[0]]).slice(0, 50);

const Heard = z.object({ heard: z.string().max(600), text: z.string().max(600), lang: z.string().optional() });
const HINDI = ["hinglish", "hi-IN", "en-IN"];
/** A second pair of ears, for when Sarvam cannot be reached or has no credit left. */
async function hearElsewhere(audio: File, type: string, lang: LangId, terms: string[], follow: boolean) {
  const name = LANGS.find((l) => l[0] === lang)?.[2] ?? "Hinglish";
  const plain = ["Hinglish", "Hindi", "English"].includes(name);
  const which = follow ? `The shopkeeper usually speaks ${name}, but may use another Indian language or English in this one. Trust the sound, not the usual language. "lang": the code of the language really spoken, one of ${LANGS.slice(1).map((l) => `${l[0]} ${l[2]}`).join(", ")}. Hindi mixed with English is hi-IN, and is never written in Bengali or Gujarati letters. Marathi, Nepali and Maithili only when their own grammar is heard. It may be` : `The language is ${name},`;
  const letters = follow ? "the language really spoken (Devanagari for Hindi, Tamil letters for Tamil, and so on; Latin letters only for English words)" : name === "Hinglish" ? "Hindi" : name;
  const inEnglish = "a faithful English translation that keeps who gave and who took";
  const got = await askJson("listen", [
    { text: `Write down exactly what the shopkeeper says in this recording. ${which} mixed with English shop words. "heard": the words as spoken, in the usual letters of ${letters}. "text": ${follow ? `the same as heard for Hindi or English, otherwise ${inEnglish}` : plain ? "the same as heard" : inEnglish}. Write quantities as they were said. Names of goods that may occur: ${terms.join(", ")}. Add nothing and guess nothing. If nobody speaks, return two empty strings.` },
    { inlineData: { mimeType: type, data: Buffer.from(await audio.arrayBuffer()).toString("base64") } },
  ], { type: "OBJECT", properties: { heard: { type: "STRING" }, text: { type: "STRING" }, lang: { type: "STRING" } }, required: ["heard", "text", ...(follow ? ["lang"] : [])] }, (v) => Heard.safeParse(v).data ?? null, 15_000);
  return got?.value ?? null;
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

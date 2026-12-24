import { z } from "zod";
import { PRODUCTS } from "@/lib/shop/sample";
import { isLang } from "@/lib/i18n/langs";
import { fail, tooMany } from "@/lib/server/limit";

const Terms = z.array(z.string().min(1).max(60)).max(50);
const KEYTERMS = PRODUCTS.flatMap((p) => [p.name, p.aliases[0]]).slice(0, 50);

export async function POST(request: Request) {
  if (tooMany(request, "listen", 40)) return fail("Thoda rukiye, phir boliye.", 429);
  const key = process.env.SARVAM_API_KEY;
  if (!key) return fail("Voice is not set up. Please type the count.", 503);

  const form0 = await request.formData();
  const audio = form0.get("audio");
  if (!(audio instanceof File) || audio.size < 800) return fail("Awaaz nahi aayi. Phir se boliye.", 400);
  if (audio.size > 4_000_000) return fail("Recording is too long. Keep it under 30 seconds.", 413);

  let terms = KEYTERMS;
  try { terms = Terms.parse(JSON.parse(String(form0.get("terms")))); } catch { /* the sample shop's names */ }
  const asked = form0.get("lang");
  const lang = isLang(asked) ? asked : "hinglish";
  const type = audio.type.split(";")[0] || "audio/webm";
  const clip = new Blob([await audio.arrayBuffer()], { type });
  const hear = async (mode: "codemix" | "transcribe" | "translate", language: string) => {
    const form = new FormData();
    form.append("file", clip, `voice.${type.split("/")[1]}`);
    form.append("model", "saaras:v4");
    form.append("mode", mode);
    form.append("language_code", language);
    form.append("keyterms", JSON.stringify(terms.length ? terms : KEYTERMS));
    const reply = await fetch("https://api.sarvam.ai/speech-to-text", { method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(15_000) });
    if (!reply.ok) throw new Error(`${mode} ${reply.status} ${(await reply.text()).slice(0, 200)}`);
    return ((await reply.json()) as { transcript?: string }).transcript ?? "";
  };

  try {
    // Hindi, Hinglish and English go straight to our parser. Other languages are also turned into English for it,
    // while the owner still sees their own words.
    if (lang === "hinglish" || lang === "hi-IN" || lang === "en-IN") {
      const text = await hear("codemix", lang === "en-IN" ? "en-IN" : "hi-IN");
      return Response.json({ text, heard: text });
    }
    const [heard, text] = await Promise.all([hear("transcribe", lang), hear("translate", lang)]);
    return Response.json({ text, heard });
  } catch (error) {
    console.error("listen", error);
    return fail("Could not hear that. Please try again or type it.", 502);
  }
}

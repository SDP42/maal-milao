import { PRODUCTS } from "@/lib/shop/sample";
import { fail, tooMany } from "@/lib/server/limit";

const KEYTERMS = PRODUCTS.flatMap((p) => [p.name, p.aliases[0]]).slice(0, 50);

export async function POST(request: Request) {
  if (tooMany(request, "listen", 20)) return fail("Thoda rukiye, phir boliye.", 429);
  const key = process.env.SARVAM_API_KEY;
  if (!key) return fail("Voice is not set up. Please type the count.", 503);

  const audio = (await request.formData()).get("audio");
  if (!(audio instanceof File) || audio.size < 800) return fail("Awaaz nahi aayi. Phir se boliye.", 400);
  if (audio.size > 4_000_000) return fail("Recording is too long. Keep it under 30 seconds.", 413);

  const type = audio.type.split(";")[0] || "audio/webm";
  const form = new FormData();
  form.append("file", new Blob([await audio.arrayBuffer()], { type }), `count.${type.split("/")[1]}`);
  form.append("model", "saaras:v4");
  form.append("mode", "codemix");
  form.append("language_code", "hi-IN");
  form.append("keyterms", JSON.stringify(KEYTERMS));

  try {
    const reply = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(20_000),
    });
    if (!reply.ok) {
      console.error("listen", reply.status, (await reply.text()).slice(0, 300));
      return fail("Could not hear that. Please try again or type it.", 502);
    }
    const { transcript } = (await reply.json()) as { transcript?: string };
    return Response.json({ text: transcript ?? "" });
  } catch (error) {
    console.error("listen", error);
    return fail("The voice service is slow. Please try again or type it.", 504);
  }
}

import { canSpeak, isLang, SECOND_VOICE } from "@/lib/i18n/langs";
import { sayAloud } from "@/lib/server/gemini";
import { fail, tooMany } from "@/lib/server/limit";
import { noteRefusal, resting } from "@/lib/server/sarvam";

export async function POST(request: Request) {
  if (tooMany(request, "speak", 30)) return fail("Too many requests.", 429);
  const { text, lang, second } = (await request.json().catch(() => ({}))) as { text?: unknown; lang?: unknown; second?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > 900) return fail("Nothing to say.", 400);
  // Asked for only after our first service and the phone's own voice both could not say it.
  if (second === true) {
    if (text.length > 400 || !isLang(lang) || !SECOND_VOICE.has(lang) || tooMany(request, "speak-second", 10)) return fail("Voice is not set up.", 503);
    const sound = await sayAloud(text);
    return sound ? new Response(sound, { headers: { "Content-Type": "audio/wav" } }) : fail("The voice service is busy.", 503);
  }
  const key = process.env.SARVAM_API_KEY;
  if (!key || resting()) return fail("Voice is not set up.", 503);

  try {
    const spoken = isLang(lang) && canSpeak(lang) && lang !== "hinglish" ? lang : "hi-IN";
    const reply = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: { "api-subscription-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: spoken, model: "bulbul:v3", speaker: "priya", pace: 1.05, speech_sample_rate: 24000 }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!reply.ok) {
      console.error("speak", reply.status, (await reply.text()).slice(0, 300));
      noteRefusal(reply.status);
      return fail("Could not speak.", resting() ? 503 : 502);
    }
    const { audios } = (await reply.json()) as { audios: string[] };
    return new Response(Buffer.from(audios[0], "base64"), { headers: { "Content-Type": "audio/wav" } });
  } catch (error) {
    console.error("speak", error);
    return fail("The voice service is slow.", 504);
  }
}

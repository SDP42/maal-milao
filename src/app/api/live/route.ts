import { samePin } from "@/lib/server/call";
import { fail, tooMany } from "@/lib/server/limit";

const set = () => { const { ELEVENLABS_API_KEY: key, ELEVENLABS_SHOP_AGENT_ID: agent, CALL_PIN: pin } = process.env; return key && agent && pin && pin.length >= 4 ? { key, agent, pin } : null; };

export async function GET() { return Response.json({ ready: !!set() }); }

/** A link that opens one conversation and expires soon. The key stays here, and the PIN keeps strangers from using up our minutes. */
export async function POST(request: Request) {
  if (tooMany(request, "live", 4)) return fail("Thoda rukiye.", 429);
  const s = set();
  if (!s) return fail("ElevenLabs abhi juda nahi hai.", 503);
  if (!samePin(request.headers.get("x-call-pin"), s.pin)) return fail("PIN galat hai.", 401);
  try {
    const reply = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(s.agent)}`, { headers: { "xi-api-key": s.key }, signal: AbortSignal.timeout(9_000) });
    if (!reply.ok) { console.error("live", reply.status); return fail("ElevenLabs ne jawab nahi diya.", 502); }
    return Response.json({ url: ((await reply.json()) as { signed_url: string }).signed_url });
  } catch (error) { console.error("live", error); return fail("ElevenLabs ne jawab nahi diya.", 504); }
}

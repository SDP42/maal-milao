import { z } from "zod";
import { phone, samePin } from "@/lib/server/call";
import { fail, tooMany } from "@/lib/server/limit";

const Body = z.object({ person: z.number().int().min(0).max(20), supplier: z.string().trim().min(1).max(60), message: z.string().trim().min(1).max(500) });
const API = "https://api.elevenlabs.io/v1/convai";

/** Without `id`: is a number connected, and who can be called. With `id`: how one call is going. */
export async function GET(request: Request) {
  if (tooMany(request, "call-read", 60)) return fail("Thoda rukiye.", 429);
  const set = phone();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return Response.json({ ready: !!set, people: set?.people.map((p) => p.label) ?? [] });
  if (!set) return fail("Phone number abhi juda nahi hai.", 503);
  if (!samePin(request.headers.get("x-call-pin"), set.pin)) return fail("PIN galat hai.", 401);
  if (!/^[\w-]{5,80}$/.test(id)) return fail("Call nahi mila.", 400);
  try {
    const reply = await fetch(`${API}/conversations/${id}`, { headers: { "xi-api-key": set.key }, signal: AbortSignal.timeout(9_000) });
    if (!reply.ok) return fail("Call ka haal nahi mila.", 502);
    const c = (await reply.json()) as { status: string; transcript?: { role: string; message: string | null }[]; analysis?: { transcript_summary?: string } | null };
    return Response.json({ status: c.status, transcript: (c.transcript ?? []).filter((t) => t.message).map((t) => ({ who: t.role === "agent" ? "agent" : "supplier", text: t.message })) });
  } catch (error) { console.error("call", error); return fail("Call ka haal nahi mila.", 504); }
}

export async function POST(request: Request) {
  if (tooMany(request, "call", 3)) return fail("Thoda rukiye.", 429);
  const set = phone();
  if (!set) return fail("Phone number abhi juda nahi hai.", 503);
  if (!samePin(request.headers.get("x-call-pin"), set.pin)) return fail("PIN galat hai.", 401);
  const body = Body.safeParse(await request.json().catch(() => null));
  const person = body.success ? set.people[body.data.person] : undefined;
  if (!body.success || !person) return fail("Kise call karna hai?", 400);
  try {
    const reply = await fetch(`${API}/${set.provider}/outbound-call`, {
      method: "POST", headers: { "xi-api-key": set.key, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({ agent_id: set.agent, agent_phone_number_id: set.line, to_number: person.number, conversation_initiation_client_data: { dynamic_variables: { supplier: body.data.supplier, message: body.data.message } } }),
    });
    const out = (await reply.json().catch(() => ({}))) as { success?: boolean; conversation_id?: string | null };
    if (!reply.ok || !out.success || !out.conversation_id) { console.error("call", reply.status); return fail("Call nahi laga.", 502); }
    return Response.json({ id: out.conversation_id });
  } catch (error) { console.error("call", error); return fail("Call nahi laga.", 504); }
}

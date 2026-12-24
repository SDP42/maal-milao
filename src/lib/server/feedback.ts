import { db, oldest, sweep } from "@/lib/server/keep";
import type { Feedback } from "@/lib/shop/feedback";

type New = Omit<Feedback, "id" | "at" | "sample">;

/** Until Supabase is connected, feedback stays in this server's memory and is lost on restart. */
const memory = ((globalThis as { __feedback?: Map<string, Feedback[]> }).__feedback ??= new Map());

export const feedbackIsSaved = () => !!db();

export async function addFeedback(code: string, entry: New): Promise<void> {
  const client = db();
  if (!client) {
    memory.set(code, [{ ...entry, id: crypto.randomUUID(), at: new Date().toISOString() }, ...(memory.get(code) ?? [])].slice(0, 50));
    if (memory.size > 500) memory.delete(memory.keys().next().value!);
    return;
  }
  const { error } = await client.from("feedback").insert({ shop_code: code, body: entry.text, kind: entry.kind, item: entry.item });
  if (error) throw error;
}

export async function listFeedback(code: string): Promise<Feedback[]> {
  const client = db();
  if (!client) return memory.get(code) ?? [];
  await sweep(client);
  const { data, error } = await client.from("feedback").select("id, created_at, body, kind, item").eq("shop_code", code).gte("created_at", oldest()).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data.map((r) => ({ id: r.id, at: r.created_at, text: r.body, kind: r.kind, item: r.item }));
}

export async function eraseFeedback(codes: string[]): Promise<void> {
  codes.forEach((code) => memory.delete(code));
  const client = db();
  if (!client) return;
  const { error } = await client.from("feedback").delete().in("shop_code", codes);
  if (error) throw error;
}

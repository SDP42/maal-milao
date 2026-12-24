import { createClient } from "@supabase/supabase-js";
import type { Feedback } from "@/lib/shop/feedback";

type New = Omit<Feedback, "id" | "at" | "sample">;

/** Until Supabase is connected, feedback stays in this server's memory and is lost on restart. */
const memory = ((globalThis as { __feedback?: Map<string, Feedback[]> }).__feedback ??= new Map());

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  return url && secret ? createClient(url, secret, { auth: { persistSession: false } }) : null;
}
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
  const { data, error } = await client.from("feedback").select("id, created_at, body, kind, item").eq("shop_code", code).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data.map((r) => ({ id: r.id, at: r.created_at, text: r.body, kind: r.kind, item: r.item }));
}

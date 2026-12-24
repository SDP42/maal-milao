import { createClient } from "@supabase/supabase-js";
import type { Post } from "@/lib/shop/inbox";

const memory = ((globalThis as { __inbox?: Map<string, Post<unknown>[]> }).__inbox ??= new Map());

function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  return url && secret ? createClient(url, secret, { auth: { persistSession: false } }) : null;
}

export async function addPost(code: string, body: unknown): Promise<void> {
  const client = db();
  if (!client) {
    memory.set(code, [{ id: crypto.randomUUID(), at: new Date().toISOString(), body }, ...(memory.get(code) ?? [])].slice(0, 20));
    if (memory.size > 500) memory.delete(memory.keys().next().value!);
    return;
  }
  const { error } = await client.from("inbox").insert({ code, body });
  if (error) throw error;
}

export async function listPosts(code: string): Promise<Post<unknown>[]> {
  const client = db();
  if (!client) return memory.get(code) ?? [];
  const { data, error } = await client.from("inbox").select("id, created_at, body").eq("code", code).order("created_at", { ascending: false }).limit(20);
  if (error) throw error;
  return data.map((r) => ({ id: r.id, at: r.created_at, body: r.body }));
}

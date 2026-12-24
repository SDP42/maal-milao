import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Messages from customers, helpers and suppliers are kept this long, then deleted. */
export const KEEP_DAYS = 90;
export const oldest = (now = Date.now()) => new Date(now - KEEP_DAYS * 86_400_000).toISOString();

export function db(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  return url && secret ? createClient(url, secret, { auth: { persistSession: false } }) : null;
}
let swept = 0;
/** Deletes what is too old, at most once an hour on each server. A failure is tried again an hour later. */
export async function sweep(client: SupabaseClient): Promise<void> {
  if (Date.now() - swept < 3_600_000) return;
  swept = Date.now();
  const done = await Promise.all(["feedback", "inbox"].map((table) => client.from(table).delete().lt("created_at", oldest())));
  done.forEach(({ error }) => { if (error) console.error("sweep", error); });
}

import { createClient } from "@supabase/supabase-js";
import vectors from "@/data/guide-vectors.json";
import { closeness } from "@/lib/engine/match";
import { GUIDE } from "@/lib/agent/guide";
import { DIMS, embed } from "./embed";

/** Below this the question is not covered, and the assistant says it does not know. Set from 30 test questions. */
export const SURE = 0.66;
export interface Hit { id: string; score: number; from: "supabase" | "file" | "words" }

/** Finds the guide entry that means the same as the question: Supabase first, then the copy in this repo, then plain words. */
export async function findGuide(question: string): Promise<Hit | null> {
  let q: number[];
  try { [q] = await embed([question], "RETRIEVAL_QUERY", 5_000); } catch (error) {
    console.error("knowledge", error);
    const best = GUIDE.map((g) => ({ id: g.id, score: closeness(question, g.ask) })).sort((a, b) => b.score - a.score)[0];
    return best.score >= 0.8 ? { ...best, from: "words" } : null;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, secret = process.env.SUPABASE_SECRET_KEY;
  if (url && secret) {
    const { data, error } = await createClient(url, secret, { auth: { persistSession: false } }).rpc("match_knowledge", { query: JSON.stringify(q), min_score: SURE, max_rows: 1 });
    if (!error) return data?.[0] ? { id: data[0].id, score: data[0].score, from: "supabase" } : null;
    console.error("knowledge", error.message);
  }
  const best = Object.entries(vectors as Record<string, number[]>).map(([id, v]) => ({ id, score: v.length === DIMS ? v.reduce((n, x, i) => n + x * q[i], 0) : 0 })).sort((a, b) => b.score - a.score)[0];
  return best && best.score >= SURE ? { ...best, from: "file" } : null;
}

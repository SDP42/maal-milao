import { closeness } from "@/lib/engine/match";
import { getBook } from "@/lib/shop/book";
import type { Helpers } from "./run";
import type { Note } from "./tools";
import { Step } from "./types";

const post = (url: string, body: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const vectors = new Map<string, number[]>();
const cosine = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / Math.sqrt(x * y); };

/** Meaning first, spelling second. Falls back to spelling alone without internet. */
async function similar(query: string, notes: Note[]): Promise<Note[]> {
  if (!query || !notes.length) return [];
  const spelling = (n: Note) => closeness(query, n.text);
  try {
    const missing = notes.filter((n) => !vectors.has(n.text)).slice(0, 60);
    const [docs, q] = await Promise.all([missing.length ? post("/api/embed", { texts: missing.map((n) => n.text), task: "RETRIEVAL_DOCUMENT" }) : null, post("/api/embed", { texts: [query], task: "RETRIEVAL_QUERY" })]);
    if ((docs && !docs.ok) || !q.ok) throw new Error();
    if (docs) (await docs.json()).vectors.forEach((v: number[], i: number) => vectors.set(missing[i].text, v));
    const target = (await q.json()).vectors[0] as number[];
    const ranked = notes.filter((n) => vectors.has(n.text)).map((n) => ({ n, s: cosine(target, vectors.get(n.text)!) * 0.8 + spelling(n) * 0.2 })).sort((a, b) => b.s - a.s);
    return ranked.filter((r) => r.s >= 0.45 && r.s >= ranked[0].s - 0.03).slice(0, 4).map((r) => r.n);
  } catch { return notes.filter((n) => spelling(n) >= 0.6).slice(0, 4); }
}

export const helpers: Helpers = {
  similar,
  guide: async (question) => {
    try { const r = await post("/api/knowledge", { question: question.slice(0, 200) }); return r.ok ? (await r.json()).hit?.id ?? null : null; } catch { return null; }
  },
  think: async (body) => {
    try {
      const reply = await post("/api/agent", { ...body, items: getBook().own?.products.slice(0, 120).map((p) => p.name) });
      return reply.ok ? Step.safeParse((await reply.json()).step).data ?? null : null;
    } catch { return null; }
  },
};

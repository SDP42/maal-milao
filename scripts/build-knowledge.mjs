// Turns the guide into vectors, saved in src/data and, when Supabase is connected, in its vector table.
// Usage: node --env-file=.env.local scripts/build-knowledge.mjs        Run it again after changing src/lib/agent/guide.ts.
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import { GUIDE } from "../src/lib/agent/guide.ts";

const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents", { method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ requests: GUIDE.map((g) => ({ model: "models/gemini-embedding-001", content: { parts: [{ text: `${g.ask}. ${g.show}` }] }, taskType: "RETRIEVAL_DOCUMENT", outputDimensionality: 768 })) }) });
if (!r.ok) { console.error("Gemini said", r.status, (await r.text()).slice(0, 200)); process.exit(1); }
const vectors = Object.fromEntries((await r.json()).embeddings.map(({ values }, i) => { const long = Math.hypot(...values); return [GUIDE[i].id, values.map((v) => +(v / long).toFixed(5))]; }));
writeFileSync("src/data/guide-vectors.json", JSON.stringify(vectors));
console.log(GUIDE.length, "entries saved in src/data/guide-vectors.json");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secret } = process.env;
if (!url || !secret) console.log("Supabase is not connected, so its table was not filled.");
else {
  const { error } = await createClient(url, secret, { auth: { persistSession: false } }).from("knowledge").upsert(GUIDE.map((g) => ({ id: g.id, title: g.title, body: g.show, source: g.source ?? null, url: g.url ?? null, embedding: JSON.stringify(vectors[g.id]) })));
  console.log(error ? `Supabase refused: ${error.message}` : "Supabase table filled.");
}

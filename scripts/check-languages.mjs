// A second model reads translated lines against their English meaning and removes the ones that say something else.
// The app then shows Hindi there. Small batches, because on a list of 300 the model once rejected correct Hindi.
// A line with a blank (an amount, a name, a date) goes if one model doubts it. Any other line goes only if both do.
// Usage: node --env-file=.env.local scripts/check-languages.mjs [--base=dir] [lang ...]   --base skips lines already in dir.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { GUIDE } from "../src/lib/agent/guide.ts";

const english = JSON.parse(readFileSync("scripts/english.json", "utf8"));
for (const g of GUIDE) english[g.hi] ??= { en: g.en };
const args = process.argv.slice(2);
const base = args.find((x) => x.startsWith("--base="))?.slice(7);
const only = args.filter((x) => !x.startsWith("--"));
const langs = only.length ? only : readdirSync("public/lang").map((f) => f.replace(".json", "")).filter((l) => l !== "en-IN");
const load = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : {});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const next = [0, 0];
/** Keeps each model under 14 calls a minute. */
async function turn(m) { const at = Math.max(Date.now(), next[m]); next[m] = at + 4400; await wait(at - Date.now()); }

async function ask(m, l, items) {
  const rows = items.map(({ k, line }, n) => ({ n, meaning: english[k].en + (english[k].note ? ` (${english[k].note})` : ""), line }));
  const prompt = `These are lines from a shopkeeper's app in language ${l}, each with its intended English meaning. Most are fine. List the "n" of only those that would mislead the shopkeeper: who owes or pays whom is reversed, two blanks are swapped, "yes" and "no" are mixed, a time is wrong, it is in another language or mixes scripts inside a word, or it means something else. Do not list lines that are only formal, short, informal or awkward. Return a JSON array of numbers, empty if none.\n${JSON.stringify(rows)}`;
  for (let i = 0; i < 6; i++) {
    await turn(m);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELS[m]}:generateContent`, { method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000), body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: { type: "ARRAY", items: { type: "INTEGER" } } } }) });
      if (r.ok) return new Set(JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? "").join("")));
    } catch { /* tries again */ }
    await wait(3000);
  }
  return null;
}

const jobs = langs.flatMap((l) => {
  const old = base ? load(`${base}/${l}.json`) : {};
  const items = Object.entries(load(`public/lang/${l}.json`)).filter(([k, line]) => old[k] !== line).map(([k, line]) => ({ k, line }));
  return Array.from({ length: Math.ceil(items.length / 45) }, (_, i) => ({ l, items: items.slice(i * 45, i * 45 + 45) }));
});
const report = {};
await Promise.all(jobs.map(async ({ l, items }) => {
  const [a, b] = await Promise.all([ask(0, l, items), ask(1, l, items)]);
  const r = (report[l] ??= { read: 0, removed: 0, unread: 0 });
  // Neither model answered: the lines are not trusted.
  const bad = items.filter(({ k }, n) => (!a && !b) || (/\{\d\}/.test(k) ? a?.has(n) || b?.has(n) : (a?.has(n) ?? true) && (b?.has(n) ?? true)));
  r.read += items.length; r.removed += bad.length; if (!a && !b) r.unread += items.length;
  const dict = load(`public/lang/${l}.json`);
  for (const { k, line } of bad) { console.log(l, "|", english[k].en, "|", line); delete dict[k]; }
  writeFileSync(`public/lang/${l}.json`, JSON.stringify(dict, null, 1));
}));
console.log(JSON.stringify(report));

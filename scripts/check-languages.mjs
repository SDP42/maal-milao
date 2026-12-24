// A second model reads every translated line against its English meaning and lists the ones that say something else.
// Those lines are removed, so the app shows Hindi there. Usage: node --env-file=.env.local scripts/check-languages.mjs [lang ...]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const english = JSON.parse(readFileSync("scripts/english.json", "utf8"));
const only = process.argv.slice(2);
const langs = only.length ? only : readdirSync("public/lang").map((f) => f.replace(".json", "")).filter((l) => l !== "en-IN");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const report = {};
async function check(l) {
  const dict = JSON.parse(readFileSync(`public/lang/${l}.json`, "utf8"));
  const keys = Object.keys(dict);
  const rows = keys.map((k, n) => ({ n, meaning: english[k].en + (english[k].note ? ` (${english[k].note})` : ""), line: dict[k] }));
  const prompt = `These are lines from a shopkeeper's app in language ${l}, each with its intended English meaning. List the "n" of every line that would mislead the shopkeeper: who owes or pays whom is reversed, two blanks are swapped, "yes" and "no" are mixed, a time (yesterday, tomorrow, before, after) is wrong, it is not in that language, or it means something else. Do not list lines that are only a little formal, short or awkward. Return a JSON array of numbers, empty if none.\n${JSON.stringify(rows)}`;
  for (let i = 0; i < 6; i++) {
    const model = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"][i % 2];
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(50_000), body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: { type: "ARRAY", items: { type: "INTEGER" } } } }) });
      if (r.ok) {
        const bad = [...new Set(JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? "").join("")))].filter((n) => keys[n]);
        for (const n of bad) { console.log(l, "|", english[keys[n]].en, "|", dict[keys[n]]); delete dict[keys[n]]; }
        writeFileSync(`public/lang/${l}.json`, JSON.stringify(dict, null, 1));
        report[l] = { kept: Object.keys(dict).length, removed: bad.length };
        return;
      }
    } catch { /* tries again */ }
    await wait(9000);
  }
  console.log(l, "NOT CHECKED");
}
for (let i = 0; i < langs.length; i += 4) await Promise.all(langs.slice(i, i + 4).map(check));
console.log(JSON.stringify(report));

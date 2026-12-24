// Builds public/lang/*.json: every sentence pattern and button label, translated once, ahead of time.
// Machine translation, not yet read by native speakers. A line whose {0} places changed is dropped, and the app shows Hindi for it.
// Usage: node --env-file=.env.local scripts/make-languages.mjs [lang ...]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(`${d}/${f.name}`) : /\.tsx?$/.test(f.name) && !/test/.test(f.name) ? [`${d}/${f.name}`] : []));
const HI = /[\u0900-\u097F]/;
/** Reads T`...` with nested ${}, giving "{0} ... {1}". */
function templates(src) {
  const out = [];
  for (let i = src.indexOf("T`"); i >= 0; i = src.indexOf("T`", i + 2)) {
    let tpl = "", n = 0, k = i + 2;
    while (src[k] !== "`") {
      if (src[k] === "$" && src[k + 1] === "{") { let depth = 1; k += 2; while (depth) { if (src[k] === "{") depth++; if (src[k] === "}") depth--; k++; } tpl += `{${n++}}`; } else tpl += src[k++];
    }
    if (HI.test(tpl)) out.push(tpl.trim());
  }
  return out;
}
const lib = ["src/lib/speech/lines.ts", "src/lib/shop/ask.ts", "src/lib/shop/brief.ts", "src/lib/shop/feedback.ts", "src/lib/agent/tools.ts", "src/lib/agent/run.ts", "src/components/munshi/useMunshi.ts"];
const speech = new Set(lib.flatMap((f) => { const s = readFileSync(f, "utf8"); return [...templates(s), ...[...s.matchAll(/(?:hi: |\? |: |\[)"([^"\n]*[\u0900-\u097F][^"\n]*)"/g)].map((m) => m[1].trim())]; }).filter((x) => x.length > 3));
const ui = new Set();
for (const f of walk("src/components")) {
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/\bt\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)) for (const q of m[1].matchAll(/"([^"]{2,})"/g)) ui.add(q[1]);
}
const munshi = readFileSync("src/components/Munshi.tsx", "utf8");
for (const name of ["TITLES", "SAYS", "LOOKED", "TABS"]) for (const m of (munshi + readFileSync("src/components/app/Frame.tsx", "utf8")).matchAll(new RegExp(`const ${name}[^\\n]*`, "g"))) for (const q of m[0].matchAll(/: "([^"]+)"|", "([^"]+)"\]/g)) ui.add(q[1] ?? q[2]);
for (const m of munshi.matchAll(/name: "([^"]+)"/g)) ui.add(m[1]);
for (const x of ["Cash", "UPI", "Udhaar", "Kharab ya phata", "Purana maal", "Nahi mila", "Daam ki baat", "Tareef", "Aur baat", "Bill theek kar denge", "Baaki maal bhej denge", "Phone par baat karni hai", "Kiske khaate mein?", "Likh diya.", "Phone mein jagah nahi hai.", "Mic ki permission chahiye. Ya neeche likhiye.", "Awaaz nahi aayi. Phir se boliye.", "Internet nahi mila. Neeche type kijiye."]) ui.add(x);
for (const x of ["khata", "upi", "cash", "stock"]) ui.delete(x);

const NAMES = { "hi-IN": "Hindi", "en-IN": "English", "bn-IN": "Bengali", "te-IN": "Telugu", "mr-IN": "Marathi", "ta-IN": "Tamil", "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam", "pa-IN": "Punjabi (Gurmukhi)", "od-IN": "Odia", "ur-IN": "Urdu", "as-IN": "Assamese", "ne-IN": "Nepali", "mai-IN": "Maithili" };
const SARVAM = ["kok-IN", "sd-IN", "ks-IN", "doi-IN", "sa-IN", "brx-IN", "mni-IN", "sat-IN"];
const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
const good = (from, to) => typeof to === "string" && to.trim() && holes(from) === holes(to);
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function gemini(lines, name, tries = 4) {
  const prompt = `Translate each line into simple spoken ${name}, as a polite woman shop assistant talks to the owner of a small Indian grocery shop. The lines are Hindi or Hindi in Latin letters; some are short button labels, keep those short. "Munshi" is the assistant's name: write it in the target script, do not translate it. Keep every {0} {1} exactly, moved to where the grammar needs it. Shop words people really use (bill, cash, UPI, rate, stock) stay. Never add blame, facts or numbers. "udhaar" is customer credit, "dena" is money the shop owes a supplier, "farak" is a difference. Return a JSON array of ${lines.length} strings in the same order.\n${JSON.stringify(lines)}`;
  for (const model of ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].slice(0, tries)) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(40_000), body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: { type: "ARRAY", items: { type: "STRING" } } } }) });
      if (r.ok) { const out = JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? "").join("")); if (out.length === lines.length) return out; } else console.log(name, model, r.status);
    } catch (e) { console.log(name, model, e.name); }
    await wait(4000);
  }
  return lines.map(() => null);
}
async function sarvam(line, to) {
  try {
    const r = await fetch("https://api.sarvam.ai/translate", { method: "POST", headers: { "api-subscription-key": process.env.SARVAM_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ input: line, source_language_code: "hi-IN", target_language_code: to, model: "sarvam-translate:v1", mode: "formal", numerals_format: "international" }) });
    return r.ok ? (await r.json()).translated_text : null;
  } catch { return null; }
}
const file = (l) => `public/lang/${l}.json`;
const read = (l) => (existsSync(file(l)) ? JSON.parse(readFileSync(file(l), "utf8")) : {});
const save = (l, all, dict) => { const kept = Object.fromEntries(all.filter((k) => dict[k]).map((k) => [k, dict[k]])); writeFileSync(file(l), JSON.stringify(kept, null, 1)); console.log(l, `${Object.keys(kept).length}/${all.length}`); };
async function build(l, all) {
  const dict = read(l);
  const parts = chunks(all.filter((k) => !dict[k]), 70);
  await Promise.all(parts.map(async (part) => { const out = await gemini(part, NAMES[l]); part.forEach((k, i) => { if (good(k, out[i])) dict[k] = out[i].trim(); }); }));
  save(l, all, dict);
}

mkdirSync("public/lang", { recursive: true });
const labels = [...ui];
const all = [...labels, ...speech];
console.log(labels.length, "labels,", speech.size, "sentence patterns");
const only = process.argv.slice(2);
const want = (l) => !only.length || only.includes(l);
if (want("hi-IN")) await build("hi-IN", labels);
const hindi = read("hi-IN");
const rest = Object.keys(NAMES).filter((l) => l !== "hi-IN" && want(l));
for (const group of chunks(rest, 5)) await Promise.all(group.map((l) => build(l, all)));
// These eight are done sentence by sentence with a model built for them. Sentence patterns with names in them only.
for (const l of SARVAM.filter(want)) {
  const dict = read(l);
  const todo = all.filter((k) => !dict[k] && (hindi[k] || speech.has(k)));
  let i = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < todo.length) { const k = todo[i++]; const out = await sarvam(hindi[k] ?? k, l); if (good(k, out)) dict[k] = out.trim(); } }));
  save(l, all, dict);
}

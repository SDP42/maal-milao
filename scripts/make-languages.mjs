// Builds public/lang/*.json: every sentence pattern and button label, translated once, ahead of time.
// Machine translation, not yet read by native speakers. scripts/english.json holds the meaning of each line, written by hand.
// A line with a lost blank, the wrong script or a new figure is dropped, and the app shows Hindi for it.
// Usage: node --env-file=.env.local scripts/make-languages.mjs [lang ...]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { GUIDE } from "../src/lib/agent/guide.ts";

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
const lib = ["src/lib/speech/lines.ts", "src/lib/shop/ask.ts", "src/lib/shop/brief.ts", "src/lib/shop/feedback.ts", "src/lib/shop/report.ts", "src/lib/shop/setup.ts", "src/lib/shop/insights.ts", "src/lib/shop/advice.ts", "src/lib/agent/contact.ts", "src/lib/agent/jobs.ts", "src/lib/agent/guide.ts", "src/lib/agent/tools.ts", "src/lib/agent/run.ts", "src/lib/agent/doing.ts", "src/lib/agent/screens.ts", "src/lib/shop/deals.ts", "src/lib/shop/packet.ts", "src/components/munshi/useMunshi.ts", "src/components/munshi/useTile.ts", "src/components/munshi/Host.tsx", "src/components/munshi/Panels.tsx", "src/components/munshi/MorePanels.tsx", "src/components/setup/ShuruForm.tsx", "src/components/Dukaan.tsx", "src/components/Packet.tsx"];
const speech = new Set(lib.flatMap((f) => { const s = readFileSync(f, "utf8"); return [...templates(s), ...[...s.matchAll(/(?:hi: |\? |: |\[|plain\()"([^"\n]*[\u0900-\u097F][^"\n]*)"/g)].map((m) => m[1].trim())]; }).filter((x) => x.length > 3));
const ui = new Set();
for (const f of walk("src/components")) {
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/\bt\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)) for (const q of m[1].matchAll(/"([^"]{2,})"/g)) ui.add(q[1]);
}
const munshi = readFileSync("src/components/Munshi.tsx", "utf8");
for (const name of ["TITLES", "SAYS", "LOOKED", "TABS"]) for (const m of (munshi + readFileSync("src/components/app/Frame.tsx", "utf8")).matchAll(new RegExp(`const ${name}[^\\n]*`, "g"))) for (const q of m[0].matchAll(/: "([^"]+)"|", "([^"]+)"\]/g)) ui.add(q[1] ?? q[2]);
for (const m of munshi.matchAll(/name: "([^"]+)"/g)) ui.add(m[1]);
for (const x of ["Saamaan mangao", "Baat batao", "Udhaar wapas aaya", "Supplier ko diya", "Galle ka farak", "Munshi, aaj ki bikri kitni hui?", "Do Maggi aur ek Surf becha", "Is hafte kya mangana hai?", "Ramesh par kitna udhaar hai?", "Count", "Bill", "Rate", "Rukiye", "Sab sahi", "Grahak", "Cash", "UPI", "Udhaar", "Kharab ya phata", "Purana maal", "Nahi mila", "Daam ki baat", "Tareef", "Aur baat", "Bill theek kar denge", "Baaki maal bhej denge", "Phone par baat karni hai", "Kiske khaate mein?", "Likh diya.", "Phone mein jagah nahi hai.", "Mic ki permission chahiye. Ya neeche likhiye.", "Awaaz nahi aayi. Phir se boliye.", "Internet nahi mila. Neeche type kijiye."]) ui.add(x);
// Automation names, their steps and short results.
const jobs = readFileSync("src/lib/agent/jobs.ts", "utf8");
for (const m of jobs.matchAll(/(?:name: |about: |look\(|result: |: |\? )"([A-Z][A-Za-z,' ]+)"/g)) ui.add(m[1]);
for (const m of readFileSync("src/components/munshi/Work.tsx", "utf8").matchAll(/const SAID[^\n]*/g)) for (const q of m[0].matchAll(/: "([^"]+)"/g)) ui.add(q[1]);
for (const x of ["kilo", "litre", "bori", "box", "nibhaya", "theek karaya", "toota", "kharab", "wapas"]) ui.add(x);
for (const x of ["Andaaza nahi hai", "7 din tak", "8 se 30 din", "30 din se purana", "7 din ki bikri ke baad andaaza aayega", "Safari mein Share dabaiye, phir Add to Home Screen.", "Chrome ya Edge ke menu mein Install chuniye. Mac ke Safari mein File, phir Add to Dock."]) ui.add(x);
// The Aage page: its tabs, cards, number boxes, goods and flags.
// Munshi on the phone: reasons, results, ways and the rules that hold a call back.
for (const f of ["src/lib/agent/contact.ts", "src/components/munshi/Room.tsx"]) { const s = readFileSync(f, "utf8"); for (const m of s.matchAll(/const (?:KIND|RESULT|WAYS)\b[^\n]*|const hold = [^\n]*/g)) for (const q of m[0].matchAll(/"([A-Z][^"]{3,})"/g)) ui.add(q[1]); }
for (const f of ["src/components/Aage.tsx", ...walk("src/components/ahead"), "src/lib/shop/events.ts"]) { const s = readFileSync(f, "utf8"); for (const m of s.matchAll(/(?:title|label)="([^"]+)"/g)) ui.add(m[1]); for (const m of s.matchAll(/^(?:export )?const (?:PARTS|KIND|KINDS|FLAG|TWO|CATEGORY|rows)\b[^\n]*|^  const rows[^\n]*/gm)) for (const q of m[0].matchAll(/: "([A-Z][^"]*)"|\["[a-z]+", "([^"]+)"\]|\["([A-Z][^"]+)", /g)) ui.add(q[1] ?? q[2] ?? q[3]); for (const m of s.matchAll(/setBad\([^)]*\)/g)) for (const q of m[0].matchAll(/"([^"]+)"/g)) ui.add(q[1]); }
for (const x of ["real", "plan", "over", "ring", "yes", "left", "ravivar|itvaar|itwar|sunday|रविवार|इतवार|संडे", "WhatsApp", "likely", "take", "less", "asked", "free", "apple", "price", " : "]) ui.delete(x);
for (const x of ["khata", "upi", "cash", "stock"]) ui.delete(x);

const english = JSON.parse(readFileSync("scripts/english.json", "utf8"));
for (const g of GUIDE) english[g.hi] ??= { en: g.en };
ui.delete("done");
// The names of languages, as an owner may say them, are for hearing and not for reading out.
const TONGUES = new Set([...readFileSync("src/lib/agent/screens.ts", "utf8").match(/const HINDI_LANG[^\n]*/)[0].matchAll(/": "([^"]+)"/g)].map((m) => m[1]));
const all = [...ui, ...speech, "नकद", "कल", "आज", "कम", "कैश"].filter((x, i, a) => a.indexOf(x) === i && !x.includes("|") && !TONGUES.has(x));
const missing = all.filter((k) => !english[k]);
if (missing.length) console.log("No English meaning yet, left out:", JSON.stringify(missing, null, 0));
if (process.argv.includes("--missing")) process.exit();
const keys = all.filter((k) => english[k]);

/** Name and the letters it must be written in. */
const LANGS = { "hi-IN": ["Hindi", "Devanagari"], "bn-IN": ["Bengali", "Bengali"], "te-IN": ["Telugu", "Telugu"], "mr-IN": ["Marathi", "Devanagari"], "ta-IN": ["Tamil", "Tamil"], "gu-IN": ["Gujarati", "Gujarati"], "kn-IN": ["Kannada", "Kannada"], "ml-IN": ["Malayalam", "Malayalam"], "pa-IN": ["Punjabi", "Gurmukhi"], "od-IN": ["Odia", "Oriya"], "ur-IN": ["Urdu", "Arabic"], "as-IN": ["Assamese", "Bengali"], "ne-IN": ["Nepali", "Devanagari"], "mai-IN": ["Maithili", "Devanagari"], "kok-IN": ["Konkani", "Devanagari"], "sd-IN": ["Sindhi", "Arabic"], "ks-IN": ["Kashmiri", "Arabic"], "doi-IN": ["Dogri", "Devanagari"], "sa-IN": ["Sanskrit", "Devanagari"], "brx-IN": ["Bodo", "Devanagari"], "mni-IN": ["Manipuri (Meitei)", "Meetei_Mayek"], "sat-IN": ["Santali", "Ol_Chiki"] };
const MODELS = (process.env.MODELS ?? "gemini-3.5-flash-lite,gemini-3.1-flash-lite").split(",");
const holes = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
/** Same blanks, right letters, and no figure that was not in the English. */
function good(key, to, script) {
  if (typeof to !== "string" || !to.trim() || holes(key) !== holes(to)) return false;
  const words = to.replace(/\{\d\}|UPI|QR|WhatsApp|ElevenLabs|Munshi|Sarvam|AI|PIN|MRP|cybercrime\.gov\.in|“[A-Za-z0-9 ]+”/g, "");
  const letters = words.match(/\p{L}/gu) ?? [];
  if (letters.length && letters.filter((c) => new RegExp(`\\p{Script=${script}}`, "u").test(c)).length / letters.length < 0.85) return false;
  // One letter or vowel sign of a third script inside a word is a slip the reader sees at once.
  if (new RegExp(`[^\\p{Script=${script}}\\p{Script=Latin}\\p{Script=Common}\\p{Script=Inherited}]`, "u").test(to)) return false;
  // In any order: "1 free on 10" is "10 par 1" in most of these languages.
  const figures = (s) => (s.replace(/\{\d\}/g, "").match(/\p{Nd}+/gu) ?? []).sort().join();
  return figures(to) === figures(english[key].en);
}
/** Lines in one request, and languages worked on at the same time. */
const PART = Number(process.env.PART ?? 85), SIDE = Number(process.env.SIDE ?? 3);
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(prompt, n, seed = 0) {
  for (let i = 0; i < 6; i++) {
    const model = MODELS[(i + seed) % MODELS.length];
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: "POST", headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(110_000), body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", responseSchema: { type: "ARRAY", items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, to: { type: "STRING" } }, required: ["n", "to"] } } } }) });
      if (r.ok) { const out = JSON.parse((await r.json()).candidates[0].content.parts.map((p) => p.text ?? "").join("")); const list = Array(n).fill(null); for (const x of out) if (x.n >= 1 && x.n <= n) list[x.n - 1] = x.to; if (list.filter(Boolean).length > n / 2) return list; console.log(model, "too few lines"); } else console.log(model, r.status);
    } catch (e) { console.log(model, e.name); }
    await wait(9000);
  }
  return Array(n).fill(null);
}
const file = (l) => `public/lang/${l}.json`;
const read = (l) => (existsSync(file(l)) ? JSON.parse(readFileSync(file(l), "utf8")) : {});
const save = (l, dict) => { const kept = Object.fromEntries(keys.filter((k) => dict[k]).map((k) => [k, dict[k]])); writeFileSync(file(l), JSON.stringify(kept, null, 1)); console.log(l, `${Object.keys(kept).length}/${keys.length}`); };
async function build(l, seed) {
  const [name, script] = LANGS[l];
  const dict = read(l);
  const todo = keys.filter((k) => !dict[k]);
  await Promise.all(chunks(todo, PART).map(async (part, c) => {
    const rows = part.map((k, i) => ({ n: i + 1, english: english[k].en, original: k, ...(english[k].note ? { blanks: english[k].note } : {}) }));
    const out = await ask(`You translate the screen labels and spoken lines of an app for owners of small Indian grocery shops into natural everyday ${name}, written in ${script.replace("_", " ")} script. Never write ${name} in any other script, and never just spell out the Hindi.
"english" is the exact meaning. "original" is the Hindi or Latin-script Hindi wording, for tone. "blanks" says what goes into {0}, {1}. Keep every blank exactly once and put it where ${name} grammar needs it, so it reads well with any name or number. Do not swap who pays whom.
Short items are button or heading labels: keep them short, with no full stop unless the english has one. "Munshi" is the assistant's name, a woman; spell it in ${script.replace("_", " ")}. Use familiar shop loanwords where people really say them. Write figures as 0-9. Add nothing.
Return a JSON array of exactly ${part.length} objects: "n" is the number of the row and "to" its translation.\n${JSON.stringify(rows)}`, part.length, seed + c);
    part.forEach((k, i) => { if (good(k, out[i], script)) dict[k] = out[i].trim(); });
  }));
  save(l, dict);
}
/** Fills what is still missing with Sarvam's model, which covers all 22 languages. Slower, one line at a time. */
async function fill(l) {
  const dict = read(l);
  for (const k of keys.filter((x) => !dict[x])) {
    try {
      const r = await fetch("https://api.sarvam.ai/translate", { method: "POST", headers: { "api-subscription-key": process.env.SARVAM_API_KEY, "Content-Type": "application/json" }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ input: english[k].en, source_language_code: "en-IN", target_language_code: l, model: "sarvam-translate:v1", mode: "formal", numerals_format: "international" }) });
      const out = r.ok ? (await r.json()).translated_text : null;
      if (good(k, out, LANGS[l][1])) dict[k] = out.trim();
      if (r.status === 429) await wait(5000);
    } catch { /* stays missing */ }
  }
  save(l, dict);
}

mkdirSync("public/lang", { recursive: true });
writeFileSync(file("en-IN"), JSON.stringify(Object.fromEntries(keys.map((k) => [k, english[k].en])), null, 1));
const only = process.argv.slice(2).filter((x) => x !== "--fill");
const step = process.argv.includes("--fill") ? fill : build;
for (const group of chunks(only.length ? only : Object.keys(LANGS), SIDE)) await Promise.all(group.map((l, i) => step(l, i)));

// Saves the keys you copy into .env.local, without showing them. It knows which key it is from how it starts.
// Usage (Mac): run node scripts/save-key.mjs first, then press Copy on each key. It stops when it has them all, or after 10 minutes.
// To replace a key you already have: node scripts/save-key.mjs --new GEMINI_API_KEY
import { execFileSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const fresh = args.includes("--new") ? args.splice(args.indexOf("--new"), 2)[1] : null;
const file = args[0] ?? ".env.local";
const read = () => readFileSync(file, "utf8");
const saved = new Set();
const missing = () => (fresh ? [fresh].filter((k) => !saved.has(k)) : ["SUPABASE_SECRET_KEY", "ELEVENLABS_API_KEY"].filter((k) => !new RegExp(`^${k}=.`, "m").test(read())));
const clipboard = () => { try { return execFileSync("pbpaste", { encoding: "utf8" }).trim(); } catch { return ""; } };
function nameOf(key) {
  if (/^sb_secret_[\w-]{10,}$/.test(key)) return "SUPABASE_SECRET_KEY";
  if (/^sb_publishable_[\w-]{10,}$/.test(key)) return "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
  if (/^sk_[0-9a-zA-Z]{20,}$/.test(key)) return "ELEVENLABS_API_KEY";
  if (/^(AIza[\w-]{30,}|AQ\.[\w-]{20,})$/.test(key)) return "GEMINI_API_KEY";
  return null;
}
function save(name, key) {
  let env = read();
  const set = (k, v) => { const line = new RegExp(`^${k}=.*$`, "m"); env = line.test(env) ? env.replace(line, () => `${k}=${v}`) : `${env.trimEnd()}\n${k}=${v}\n`; };
  set(name, key);
  // Guards the paid voice from strangers. Read it in .env.local when the app asks for it.
  if (!/^CALL_PIN=./m.test(env)) set("CALL_PIN", String(randomInt(100_000, 1_000_000)));
  writeFileSync(file, env);
  saved.add(name);
}

const end = Date.now() + 10 * 60_000;
let last = fresh ? clipboard() : ""; // when replacing, an old key still on the clipboard does not count
console.log(`Waiting for: ${missing().join(", ") || "nothing"}. Now press Copy next to each key.`);
while (missing().length && Date.now() < end) {
  const now = clipboard();
  if (now !== last) {
    last = now;
    const name = nameOf(now);
    if (name && (!fresh || name === fresh)) { save(name, now); console.log(`Saved ${name}. Still needed: ${missing().join(", ") || "nothing"}.`); }
    else if (now.includes("•") || now.includes("...")) console.log("That copy was hidden behind dots. Use the copy icon, or show the key first.");
  }
  await new Promise((r) => setTimeout(r, 400));
}
console.log(missing().length ? "Time is up. Run this again when you are ready." : "All keys are saved. You can close this.");

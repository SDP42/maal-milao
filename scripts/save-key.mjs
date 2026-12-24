// Saves the key you just copied into .env.local, without showing it. It knows which key it is from how it starts.
// Usage (Mac): copy the key, then run: pbpaste | node scripts/save-key.mjs
import { randomInt } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const file = process.argv[2] ?? ".env.local";
const key = readFileSync(0, "utf8").trim();
const name = /^sb_secret_[\w-]{10,}$/.test(key) ? "SUPABASE_SECRET_KEY" : /^sb_publishable_[\w-]{10,}$/.test(key) ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" : /^sk_[0-9a-zA-Z]{20,}$/.test(key) ? "ELEVENLABS_API_KEY" : null;
if (!name) { console.error("That is not a Supabase or ElevenLabs key. Press Copy next to the key, then run this again."); process.exit(1); }
let env = readFileSync(file, "utf8");
const set = (k, v) => { const line = new RegExp(`^${k}=.*$`, "m"); env = line.test(env) ? env.replace(line, () => `${k}=${v}`) : `${env.trimEnd()}\n${k}=${v}\n`; };
set(name, key);
// Guards the paid voice from strangers. Read it in .env.local when the app asks for it.
if (!/^CALL_PIN=./m.test(env)) set("CALL_PIN", String(randomInt(100_000, 1_000_000)));
writeFileSync(file, env);
console.log(`Saved as ${name}. Still empty: ${["SUPABASE_SECRET_KEY", "ELEVENLABS_API_KEY"].filter((k) => !new RegExp(`^${k}=.`, "m").test(env)).join(", ") || "nothing"}.`);

import { carries, otherNames } from "./loose";
import type { Product } from "./types";

const DEVANAGARI: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", च: "ch", छ: "chh", ज: "j", झ: "jh", ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n",
  त: "t", थ: "th", द: "d", ध: "dh", न: "n", प: "p", फ: "f", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v",
  श: "sh", ष: "sh", स: "s", ह: "h", अ: "a", आ: "a", इ: "i", ई: "i", उ: "u", ऊ: "u", ए: "e", ऐ: "ai", ओ: "o", औ: "au",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ं": "n", "ँ": "n",
  "्": "", "़": "", "ः": "", "ॉ": "o", "ॅ": "a",
};

export function normalise(text: string): string {
  return [...text.toLowerCase()].map((c) => DEVANAGARI[c] ?? c).join("")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function pairs(text: string): Map<string, number> {
  const s = ` ${text} `;
  const out = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) out.set(s.slice(i, i + 2), (out.get(s.slice(i, i + 2)) ?? 0) + 1);
  return out;
}

function similar(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const x = pairs(a);
  const y = pairs(b);
  let same = 0;
  let size = 0;
  for (const [k, n] of x) { same += Math.min(n, y.get(k) ?? 0); size += n; }
  for (const n of y.values()) size += n;
  return (2 * same) / size;
}

/** How alike two names are, from 0 to 1. */
export function closeness(text: string, name: string): number {
  const a = normalise(text);
  const b = normalise(name);
  // Hearing writes "parleji" or "parle ji" as it likes.
  if (a && a.replaceAll(" ", "") === b.replaceAll(" ", "")) return 1;
  const whole = similar(a, b);
  const left = a.split(" ");
  const right = b.split(" ");
  const [few, many] = left.length <= right.length ? [left, right] : [right, left];
  // Every word of the shorter name must find a partner in the longer one.
  const cover = few.reduce((sum, w) => sum + Math.max(...many.map((m) => similar(w, m))), 0) / few.length;
  return Math.max(whole, cover * 0.95);
}

export interface Match {
  product: Product | null;
  score: number;
  /** Close candidates, when it is not safe to choose. */
  choices: Product[];
}

const SURE = 0.72;
const MARGIN = 0.08;

const known = new Map<string, string[]>();
/** Bills print "SUGAR", owners say "cheeni". Worked out once for each name. */
const namesOf = (name: string) => { let all = known.get(name); if (!all) known.set(name, (all = otherNames(name))); return all; };

/** Links a spoken or printed name to a product, or offers choices when unsure. */
export function matchProduct(text: string, products: Product[]): Match {
  const ranked = products
    .filter((product) => carries(text, [product.name, ...product.aliases]))
    .map((product) => ({ product, score: Math.max(...[product.name, ...product.aliases, ...namesOf(product.name)].map((n) => closeness(text, n))) }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (!best || best.score < 0.5) return { product: null, score: best?.score ?? 0, choices: [] };
  if (best.score >= SURE && (!second || best.score - second.score >= MARGIN)) {
    return { product: best.product, score: best.score, choices: [] };
  }
  return {
    product: null,
    score: best.score,
    choices: ranked.filter((r) => r.score >= 0.5 && best.score - r.score < 0.15).slice(0, 3).map((r) => r.product),
  };
}

const VOWEL: Record<string, string> = { "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ृ": "ri", "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au" };
const LETTER: Record<string, string> = { "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n", "प": "p", "फ": "f", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh", "ष": "sh", "स": "s", "ह": "h" };
/** A Hindi-script name in Latin letters, close enough to compare: "रमेश" gives "ramesh". Other text is left as it is. */
export function roman(text: string): string {
  if (!/[\u0900-\u097F]/.test(text)) return text;
  const c = [...text.normalize("NFC").replace(/़/g, "")];
  return c.map((x, i) => {
    if (LETTER[x]) return LETTER[x] + (c[i + 1] && (LETTER[c[i + 1]] || c[i + 1] === "ं") ? "a" : "");
    return VOWEL[x] ?? (x === "ं" || x === "ँ" ? "n" : x === "्" ? "" : x);
  }).join("");
}

const bones = (w: string) => roman(w).toLowerCase().replace(/[^a-z]/g, "").replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
/** How alike two names are when one was heard and the other was typed. "ट्रेडर्स" and "Traders" differ only in their vowels. */
export function alike(heard: string, name: string): number {
  const a = bones(heard);
  return Math.max(closeness(heard, name), closeness(roman(heard), name), a.length >= 4 && a === bones(name) ? 0.9 : 0);
}

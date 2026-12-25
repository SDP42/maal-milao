import { parseCount, words } from "./count";
import { readNumber } from "./numbers";

const BAD = /^(kharab|phat\p{L}*|fat[aei]|toot\p{L}*|tut[aei]|leak\p{L}*|sad[aei]|damaged?|broken|torn|खराब|ख़राब|फट[\p{L}\p{M}]*|टूट[\p{L}\p{M}]*|लीक|सड़[\p{L}\p{M}]*)$/u;
const TAIL = new Set(["hue", "hua", "hui", "gaye", "gaya", "gayi", "nikle", "nikla", "nikli", "usme", "usmein", "mein", "se", "हुए", "हुआ", "हुई", "गए", "गया", "गई", "निकले", "निकला", "निकली", "उसमें", "में", "से"]);

export interface Damaged { /** The item's name, as it was said. */ spoken: string; quantity: number }
/**
 * Torn or broken pieces said while counting: "Surf 18, do phate hue", "do Surf toote hain", "Maggi 40 mein se 3 kharab".
 * `rest` is the count without them. A sentence that names no number of bad pieces is left as it is.
 */
export function damagedIn(text: string): { rest: string; bad: Damaged[] } {
  const rest: string[] = [], bad: Damaged[] = [];
  let item = "";
  for (const part of text.split(/[,;|।]|\s(?:aur|and|और)\s/i)) {
    const all = words(part);
    const at = all.findIndex((w) => BAD.test(w));
    if (at < 0) { rest.push(part.trim()); item = parseCount(part).at(-1)?.spoken ?? item; continue; }
    const nums: { n: number; from: number; to: number }[] = [];
    for (let i = 0; i < all.length;) { const x = readNumber(all, i); if (x) { nums.push({ n: x.value, from: i, to: i + x.used }); i += x.used; } else i++; }
    // The number nearest before the word is the bad one, or else the first after it.
    let near = nums.filter((x) => x.to <= at).at(-1) ?? nums.find((x) => x.from > at);
    if (!near) { rest.push(part.trim()); continue; }
    // "Surf sau do phate" is a hundred with two torn, not a hundred and two torn.
    const last = near.to - near.from > 1 && nums.length === 1 ? readNumber(all, near.to - 1) : null;
    if (last && readNumber(all.slice(near.from, near.to - 1), 0)) near = { n: last.value, from: near.to - 1, to: near.to };
    const { from, to } = near;
    const others = all.filter((w, i) => (i < from || i >= to) && !BAD.test(w) && !TAIL.has(w)).join(" ");
    const lines = parseCount(others);
    item = lines[0]?.spoken ?? item;
    if (lines.some((l) => l.quantity !== null)) rest.push(others);
    if (item) bad.push({ spoken: item, quantity: near.n });
    else rest.push(part.trim());
  }
  return { rest: rest.filter(Boolean).join(", "), bad };
}

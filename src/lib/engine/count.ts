import { isLoose, measureOf, round } from "./loose";
import { readNumber, toLatinDigits, type NumberAt } from "./numbers";
import type { CountLine, Unit } from "./types";

const CASE = new Set(["box", "boxes", "case", "cases", "carton", "peti", "dabba", "dabbe", "पेटी", "डब्बा", "डब्बे", "बॉक्स", "कार्टन"]);
const SACK = new Set(["bori", "boriyan", "boriya", "bora", "katta", "katte", "bag", "bags", "sack", "sacks", "बोरी", "बोरियां", "बोरा", "कट्टा", "कट्टे", "बैग"]);
const PIECE = new Set(["piece", "pieces", "pcs", "pc", "packet", "packets", "pack", "packs", "nag", "पीस", "पैकेट", "नग"]);
const FILLER = new Set(["aur", "and", "is", "are", "there", "और", "hai", "hain", "है", "हैं", "ke", "ka", "ki", "के", "का", "की", "phir", "फिर", "bhi", "भी", "aaya", "aaye", "आया", "आए", "wala", "वाला", "toh", "तो", "haan", "हां", "हाँ"]);
const HALF = new Set(["aadha", "adha", "aadhi", "half", "आधा", "आधी"]);
const QUARTER = new Map([["sava", 1.25], ["sawa", 1.25], ["सवा", 1.25], ["pauna", 0.75], ["paun", 0.75], ["पौना", 0.75], ["पौन", 0.75]]);
const NOT = new Set(["nahi", "nahin", "no", "नहीं"]);
/** "Do" is two, but in "likh do" and "wapas kar do" it only means please. */
const PLEASE = new Set(["do", "दो"]);
const VERB = /^(likh|kar|de|bata|dikha|rakh|hata|bhej|nikal|nikaal|jod|ghata|bana|suna|chhod|chhor|rehne|band|mita|khol|laga|padh|bol|लिख|कर|दे|बता|दिखा|रख|हटा|भेज|निकाल|जोड़|घटा|बना|सुना|छोड़|रहने|बंद|मिटा|खोल|लगा|पढ़|बोल)$/;
/** The "do" of "likh do" and "wapas kar do" asks for something. It is not a two. */
export const isRequest = (tokens: string[], i: number) => PLEASE.has(tokens[i]) && VERB.test(tokens[i - 1] ?? "");

export function words(text: string): string[] {
  return toLatinDigits(text.toLowerCase())
    .replace(/(\d),(?=\d{2,3}\b)/g, "$1")
    .replace(/[,;|।]|\.(?!\d)/g, " , ")
    .replace(/[^\p{L}\p{M}\p{N},.\-+]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** A number, or "aadha" and "sava" when a weight follows: "sava kilo" is 1.25 kilos. */
function numberAt(tokens: string[], i: number): NumberAt | null {
  const found = readNumber(tokens, i);
  if (found) return found;
  const part = HALF.has(tokens[i]) ? 0.5 : QUARTER.get(tokens[i]);
  return part && (measureOf(tokens[i + 1]) || SACK.has(tokens[i + 1]) || CASE.has(tokens[i + 1])) ? { value: part, used: 1 } : null;
}

/**
 * Turns "Surf 18, Maggi 40", "18 Surf aur 40 Maggi" or "Cheeni 48 kilo" into lines.
 * The number may come before or after the name. A name with no number keeps
 * a null quantity, so the owner is asked instead of the app guessing.
 */
export function parseCount(text: string): CountLine[] {
  // "48kg" is a number and a unit. "Surf 1kg 18" is a size in the name, sorted out below.
  const tokens = words(text).flatMap((w) => { const m = /^(\d+(?:\.\d+)?)(\p{L}[\p{L}\p{M}]*)$/u.exec(w); return m && measureOf(m[2]) ? [m[1], m[2]] : [w]; });
  type Part = { type: "num"; value: number; unit: Unit; said: string } | { type: "name"; text: string } | { type: "stop" } | { type: "not" };
  const parts: Part[] = [];
  let name: string[] = [];
  const flush = () => {
    if (name.length) parts.push({ type: "name", text: name.join(" ") });
    name = [];
  };

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === ",") {
      flush();
      parts.push({ type: "stop" });
      continue;
    }
    if (NOT.has(token)) {
      flush();
      parts.push({ type: "not" });
      continue;
    }
    if (isRequest(tokens, i)) {
      if (name.at(-1) === tokens[i - 1]) name.pop();
      continue;
    }
    const number = numberAt(tokens, i);
    if (number) {
      flush();
      i += number.used - 1;
      const next = tokens[i + 1];
      let unit: Unit = "unknown", { value } = number;
      const loose = measureOf(next);
      if (loose) { unit = loose[0]; value = round(value * loose[1]); }
      else if (CASE.has(next)) unit = "case";
      else if (SACK.has(next)) unit = "sack";
      else if (PIECE.has(next)) unit = "piece";
      if (unit !== "unknown") i++;
      // "5 kilo 500 gram" is one weight.
      const more = loose ? readNumber(tokens, i + 1) : null;
      const small = more ? measureOf(tokens[i + 1 + more.used]) : null;
      if (more && small && small[0] === loose![0] && small[1] < loose![1]) { value = round(value + more.value * small[1]); i += more.used + 1; }
      parts.push({ type: "num", value, unit, said: `${number.value}${loose ? next : ""}` });
      continue;
    }
    if (FILLER.has(token) || CASE.has(token) || PIECE.has(token) || SACK.has(token)) continue;
    name.push(token);
  }
  flush();

  // "18 nahi, 20": the later number replaces the earlier one.
  for (let i = 0; i < parts.length; i++) {
    if (parts[i].type !== "not") continue;
    let before = i - 1;
    while (before >= 0 && parts[before].type === "stop") before--;
    let after = i + 1;
    while (after < parts.length && parts[after].type === "stop") after++;
    if (parts[before]?.type === "num" && parts[after]?.type === "num") {
      parts.splice(before, after - before);
      i = before;
    } else {
      parts.splice(i, 1);
      i--;
    }
  }

  // In "Surf 1 kg 18" and "1 kg Surf 18" the weight is the size of the packet, so it belongs to the name.
  for (let i = 0; i < parts.length; i++) {
    const size = parts[i], next = parts[i + 1], after = parts[i + 2], before = parts[i - 1];
    if (size.type !== "num" || !isLoose(size.unit)) continue;
    if (before?.type === "name" && next?.type === "num" && !isLoose(next.unit)) { parts.splice(i - 1, 2, { type: "name", text: `${before.text} ${size.said}` }); i--; }
    else if ((!before || before.type === "stop") && next?.type === "name" && after?.type === "num" && !isLoose(after.unit) && (!parts[i + 3] || parts[i + 3].type === "stop")) parts.splice(i, 2, { type: "name", text: `${next.text} ${size.said}` });
  }

  const clean = parts.filter((p) => p.type !== "stop") as Exclude<Part, { type: "stop" } | { type: "not" }>[];
  const numberFirst = clean[0]?.type === "num";
  const lines: CountLine[] = [];
  for (let i = 0; i < clean.length; i++) {
    const part = clean[i];
    const next = clean[i + 1];
    if (numberFirst && part.type === "num" && next?.type === "name") {
      lines.push({ spoken: next.text, quantity: part.value, unit: part.unit });
      i++;
    } else if (part.type === "name") {
      const number = !numberFirst && next?.type === "num" ? next : null;
      lines.push({ spoken: part.text, quantity: number?.value ?? null, unit: number?.unit ?? "unknown" });
      if (number) i++;
    }
  }
  return lines;
}

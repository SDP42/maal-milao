import { readNumber, toLatinDigits } from "./numbers";
import type { CountLine, Unit } from "./types";

const CASE = new Set(["box", "boxes", "case", "cases", "carton", "peti", "dabba", "dabbe", "पेटी", "डब्बा", "डब्बे", "बॉक्स", "कार्टन"]);
const PIECE = new Set(["piece", "pieces", "pcs", "pc", "packet", "packets", "pack", "packs", "nag", "पीस", "पैकेट", "नग"]);
const FILLER = new Set(["aur", "and", "और", "hai", "hain", "है", "हैं", "ke", "ka", "ki", "के", "का", "की", "phir", "फिर", "bhi", "भी", "aaya", "aaye", "आया", "आए", "wala", "वाला", "toh", "तो", "haan", "हां", "हाँ"]);
const NOT = new Set(["nahi", "nahin", "no", "नहीं"]);

export function words(text: string): string[] {
  return toLatinDigits(text.toLowerCase())
    .replace(/(\d),(?=\d{2,3}\b)/g, "$1")
    .replace(/[,;|।]|\.(?!\d)/g, " , ")
    .replace(/[^\p{L}\p{M}\p{N},.\-+]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * Turns "Surf 18, Maggi 40" or "18 Surf aur 40 Maggi" into lines.
 * The number may come before or after the name. A name with no number keeps
 * a null quantity, so the owner is asked instead of the app guessing.
 */
export function parseCount(text: string): CountLine[] {
  const tokens = words(text);
  type Part = { type: "num"; value: number; unit: Unit } | { type: "name"; text: string } | { type: "stop" } | { type: "not" };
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
    const number = readNumber(tokens, i);
    if (number) {
      flush();
      i += number.used - 1;
      const next = tokens[i + 1];
      let unit: Unit = "unknown";
      if (CASE.has(next)) unit = "case";
      else if (PIECE.has(next)) unit = "piece";
      if (unit !== "unknown") i++;
      parts.push({ type: "num", value: number.value, unit });
      continue;
    }
    if (FILLER.has(token) || CASE.has(token) || PIECE.has(token)) continue;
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

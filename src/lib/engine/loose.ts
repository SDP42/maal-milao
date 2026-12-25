import type { Unit } from "./types";

/** Loose goods are weighed or measured, not counted. Amounts are kept in kilos and litres. */
export type Loose = "kg" | "litre";
export const isLoose = (unit: Unit): unit is Loose => unit === "kg" || unit === "litre";
/** Scales differ a little, so a gap under 100 grams is not called short. */
export const SLACK = 0.1;
/** The short word beside a number on screen. Pieces need none. */
export const LABEL: Partial<Record<Unit, string>> = { case: "box", sack: "bori", kg: "kilo", litre: "litre" };
export const round = (n: number) => Math.round(n * 1000) / 1000;

const WORDS: [Loose, number, string][] = [
  ["kg", 1, "kilo kg kgs kilos kilogram kilograms किलो किलोग्राम केजी"], ["kg", 0.001, "g gm gms gram grams ग्राम"], ["kg", 100, "quintal quintals qtl kuntal क्विंटल कुंतल कुंटल"],
  ["litre", 1, "l ltr ltrs litre litres liter liters लीटर"], ["litre", 0.001, "ml एमएल"],
];
const MEASURE = new Map<string, [Loose, number]>(WORDS.flatMap(([unit, size, names]) => names.split(" ").map((n): [string, [Loose, number]] => [n, [unit, size]])));
export const measureOf = (word: string | undefined) => (word ? MEASURE.get(word) ?? null : null);

/** The size written in a name: "SUGAR 50 KG" is 50 kilos, "MAGGI 70G" is 0.07. */
export function sizeIn(text: string): { unit: Loose; value: number } | null {
  const all = [...text.toLowerCase().matchAll(/(\d+(?:\.\d+)?)\s*(\p{L}[\p{L}\p{M}]*)/gu)];
  for (const [, n, word] of all.reverse()) { const m = measureOf(word); if (m && Number(n) > 0) return { unit: m[0], value: round(Number(n) * m[1]) }; }
  return null;
}

/** The same thing as the owner says it and as bills print it. Only plain goods, never a brand. */
const NAMES = [
  "sugar|cheeni|chini|shakkar|चीनी|शक्कर", "rice|chawal|चावल", "wheat|gehu|gehun|गेहूं|गेहूँ", "atta|wheat flour|aata|आटा", "maida|refined flour|मैदा", "besan|gram flour|बेसन", "sooji|suji|rava|semolina|सूजी|रवा", "poha|flattened rice|chivda|पोहा",
  "toor dal|tur dal|arhar dal|tuvar dal|arhar|अरहर दाल|तूर दाल", "chana dal|चना दाल", "moong dal|mung dal|मूंग दाल", "urad dal|उड़द दाल", "masoor dal|masur dal|मसूर दाल", "kabuli chana|chickpeas|chole|काबुली चना|छोले", "rajma|kidney beans|राजमा",
  "salt|namak|नमक", "jaggery|gud|gur|गुड़", "groundnut|peanut|moongfali|mungfali|मूंगफली", "turmeric|haldi|हल्दी", "chilli powder|red chilli|lal mirch|mirchi|लाल मिर्च", "coriander|dhania|dhaniya|धनिया", "cumin|jeera|zeera|जीरा", "mustard oil|sarson tel|sarson ka tel|सरसों का तेल", "potato|aloo|आलू", "onion|pyaz|pyaaz|प्याज",
].map((x) => x.split("|"));
const plain = (text: string) => text.toLowerCase().replace(/\d+(?:\.\d+)?\s*(?:kgs?|gms?|g|ltrs?|l|ml|qtl)?(?=$|[^\p{L}\p{N}])/gu, " ").replace(/[^\p{L}\p{M}]+/gu, " ").replace(/(^|\s)(loose|bag|bags|bori|katta|new|old|no|fine|desi)(?=\s|$)/g, " ").trim().replace(/\s+/g, " ");
function groupIn(text: string): { all: string[]; said: string } | null {
  const name = ` ${plain(text)} `;
  return NAMES.flatMap((all) => { const said = all.filter((n) => name.includes(` ${n} `)).sort((a, b) => b.length - a.length)[0]; return said ? [{ all, said }] : []; }).sort((a, b) => b.said.length - a.said.length)[0] ?? null;
}
/** Other names for a plain item. Empty for a longer name, so "sugar free biscuit" is never taken for sugar. */
export function otherNames(text: string): string[] {
  const hit = groupIn(text);
  if (!hit) return [];
  const rest = hit.all.reduce((left, n) => left.replace(` ${n} `, " "), ` ${plain(text)} `).trim();
  return rest.split(" ").filter((w) => w.length > 1).length <= 1 ? hit.all : [];
}
/** "Sarson tel" shares a word with "Fortune Oil, tel", but it is another oil. A plain name of two words fits only goods that carry it. */
export function carries(text: string, names: string[]): boolean {
  const hit = groupIn(text);
  return !hit?.said.includes(" ") || names.some((n) => { const name = ` ${plain(n)} `; return hit.all.some((g) => name.includes(` ${g} `)); });
}

/** Words that are surely goods, even if this shop has never listed them: a weight, a sack, a box or a plain item such as sugar. */
export const isGoods = (l: { spoken: string; quantity: number | null; unit: Unit }) => l.quantity !== null && (LABEL[l.unit] !== undefined || otherNames(l.spoken).length > 0);

import type { Product } from "@/lib/engine/types";
import list from "@/data/events.json";
import type { Book } from "./book";
import { dayOf } from "./till";

export interface ShopEvent {
  id: string; name: string; name_hi: string; kind: "festival" | "fast" | "national" | "season" | "sport"; faith: string | null;
  start: string; end: string; regions: string[]; confirmed: boolean; /** The moon decides the day, so it can move by one. */ moon: boolean;
  lead_days: number; up: string[]; down: string[]; strength: "up" | "strong up"; uplift: number | null; uplift_source: string | null; source: string;
}
export const EVENTS = list as ShopEvent[];

/** What kind of goods a product is, from the words in its name. The first match wins. */
const WORDS: [string, RegExp][] = [
  ["toothpaste", /colgate|pepsodent|closeup|dabur red|tooth|dant|मंजन|कोलगेट/i],
  ["detergent", /surf|ariel|tide|rin\b|wheel|ghadi|nirma|detergent|washing|सर्फ/i],
  ["soap", /lifebuoy|lux\b|dettol|santoor|soap|sabun|साबुन|लाइफबॉय/i],
  ["noodles", /maggi|noodle|yippee|pasta|मैगी/i],
  ["biscuits", /parle.?g|biscuit|good ?day|marie|oreo|monaco|cookie|rusk|बिस्क|पारले/i],
  ["sewai", /sewai|seviyan|vermicelli|सेव/i],
  ["vrat_foods", /sabudana|kuttu|singhara|sendha|rajgira|samak|makhana|साबूदाना|कुट्टू|सेंधा|मखाना/i],
  ["dates", /khajur|\bdates\b|खजूर/i],
  ["dry_fruits", /kaju|badam|kishmish|pista|akhrot|almond|cashew|raisin|काजू|बादाम|किशमिश/i],
  ["ghee", /ghee|घी/i], ["oil", /\boil\b|\btel\b|तेल|mustard/i], ["atta", /atta|आटा/i], ["maida", /maida|besan|suji|मैदा|बेसन|सूजी/i],
  ["sugar", /sugar|cheeni|chini|gud\b|jaggery|चीनी|गुड़/i], ["salt", /salt|namak(?!een)|नमक(?!ीन)/i], ["rice", /rice|chawal|basmati|poha|चावल|पोहा/i],
  ["dal", /\bdal\b|toor|moong|chana|rajma|दाल|चना/i], ["tea", /\btea\b|chai|coffee|चाय/i], ["ice_cream", /ice ?cream|kulfi|आइसक्रीम/i], ["milk", /milk|doodh|dahi|paneer|curd|दूध|दही/i],
  ["sweets", /sweet|mithai|soan|gulab jamun|मिठाई/i], ["gifts", /celebrations|gift|chocolate|dairy milk|cadbury|kitkat/i], ["cold_drinks", /coke|coca|pepsi|sprite|thums|limca|frooti|maaza|cold drink|juice|rooh ?afza/i],
  ["snacks", /chips|lay'?s|kurkure|namkeen|bhujia|haldiram|नमकीन/i], ["spices", /masala|haldi|mirch|dhaniya|jeera|मसाला|हल्दी|मिर्च/i], ["candles", /candle|mombatti|diya|मोमबत्ती|दीया/i],
  ["puja", /agarbatti|puja|pooja|kapoor|camphor|अगरबत्ती|पूजा|कपूर/i], ["colours", /gulal|colour|rang\b|गुलाल/i], ["eggs", /\beggs?\b|anda|अंडा/i],
];
export const categoryOf = (p: Pick<Product, "name" | "aliases">): string | null => WORDS.find(([, r]) => r.test(p.name))?.[0] ?? WORDS.find(([, r]) => r.test(p.aliases.join(" ")))?.[0] ?? null;
export const CATEGORY: Record<string, string> = { noodles: "Noodles", biscuits: "Biscuit", detergent: "Kapde ka powder", soap: "Sabun", toothpaste: "Toothpaste", oil: "Tel", ghee: "Ghee", atta: "Atta", maida: "Maida aur besan", sugar: "Cheeni aur gud", salt: "Namak", rice: "Chawal", dal: "Dal", tea: "Chai", milk: "Doodh", dry_fruits: "Dry fruits", sweets: "Mithai", snacks: "Namkeen aur chips", cold_drinks: "Cold drink", spices: "Masale", dates: "Khajur", sewai: "Sewai", puja: "Puja ka saamaan", candles: "Diya aur mombatti", vrat_foods: "Vrat ka saamaan", eggs: "Ande", colours: "Rang", gifts: "Gift aur chocolate", ice_cream: "Ice cream" };

const DAY = 86_400_000;
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/** Everything the owner chose for looking ahead. Saved with the shop's book. */
export interface Plan { region?: string; /** Faiths whose days the owner's customers keep. Empty means all. */ faiths?: string[]; /** Percent more to plan for on a normal festival. */ extra?: number; cash?: number; spend?: number }
/** Nobody has measured this for the shop. It is a starting point the owner can move. */
export const START_EXTRA = 25;

/** Until the owner picks a state, only days kept across India count. Two states have their own Deepavali date. */
const fits = (e: ShopEvent, plan: Plan) => (e.regions.includes("all") || (!!plan.region && e.regions.includes(plan.region))) && !(e.id === "diwali-2027" && EVENTS.some((x) => x.id === "deepavali-south-2027" && x.regions.includes(plan.region ?? ""))) && (!plan.faiths?.length || !e.faith || plan.faiths.includes(e.faith));
/** A season lasts for weeks and the forecast already follows it, so it is shown but never multiplied. */
export const isLong = (e: ShopEvent) => e.kind === "season" || between(e.start, e.end) > 35;
export const upcoming = (now: Date, days: number, plan: Plan = {}): ShopEvent[] => {
  const today = dayOf(now);
  return EVENTS.filter((e) => e.end >= today && e.start <= addDays(today, days) && fits(e, plan)).sort((a, b) => a.start.localeCompare(b.start));
};
/** The days people buy for it: some days before, up to the day itself, or to the end of a fast. */
export const buying = (e: ShopEvent) => ({ from: addDays(e.start, -e.lead_days), to: between(e.start, e.end) > 1 ? e.end : e.start });

export interface Learned { factor: number; events: string[] }
/**
 * What earlier events really did to one product in this shop: sales a day while people were buying for it,
 * against the three weeks before. Pulled toward the plan while there are few events to go on.
 */
export function learn(book: Book, product: Product, plan: Plan, now: Date): Learned {
  const base = 1 + (plan.extra ?? START_EXTRA) / 100;
  const category = categoryOf(product);
  const sales = book.sales ?? [];
  if (!category || !sales.length) return { factor: base, events: [] };
  const byDay = new Map<string, number>();
  let first = dayOf(now);
  for (const s of sales) { const d = dayOf(s.at); if (d < first) first = d; for (const l of s.lines) if (l.productId === product.id) byDay.set(d, (byDay.get(d) ?? 0) + l.pieces); }
  const today = dayOf(now);
  const seen = EVENTS.filter((e) => !isLong(e) && e.up.includes(category) && fits(e, plan)).flatMap((e) => {
    const w = buying(e);
    if (w.to >= today || addDays(w.from, -14) < first) return [];
    const rate = (from: string, to: string) => { let n = 0, days = 0; for (let d = from; d <= to; d = addDays(d, 1)) { n += byDay.get(d) ?? 0; days++; } return n / days; };
    const before = rate(addDays(w.from, -21) < first ? first : addDays(w.from, -21), addDays(w.from, -1));
    return before > 0.3 && between(w.from, w.to) >= 2 ? [{ name: e.name, ratio: Math.min(4, Math.max(0.5, rate(w.from, w.to) / before)) }] : [];
  });
  return { factor: (base * 2 + seen.reduce((n, x) => n + x.ratio, 0)) / (2 + seen.length), events: seen.map((x) => x.name) };
}

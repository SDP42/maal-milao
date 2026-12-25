import { isAbout, sameSupplier } from "@/lib/engine/check";
import { words } from "@/lib/engine/count";
import { measureOf, otherNames, sizeIn } from "@/lib/engine/loose";
import { closeness } from "@/lib/engine/match";
import { readNumber } from "@/lib/engine/numbers";
import type { Agreed, Bill, CheckResult, Measure, Product } from "@/lib/engine/types";
import { J, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { change, type Book } from "./book";
import type { Claim } from "./care";

/** What a supplier said on the phone or at the counter, kept until his bill comes. "fixed" means the bill was wrong and he put it right. */
export interface Deal extends Agreed { id: string; state: "open" | "kept" | "fixed" | "broken"; bill?: string | null; rupees?: number | null }

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const id = () => crypto.randomUUID();
const about = (d: Deal, o: Pick<Agreed, "supplier" | "productId" | "item">) => sameSupplier(d.supplier, o.supplier) && (d.productId && o.productId ? d.productId === o.productId : closeness(d.item, o.item) >= 0.85);

export const openDeals = (book: Book, supplier?: string | null): Deal[] => (book.deals ?? []).filter((d) => d.state === "open" && (!supplier || sameSupplier(d.supplier, supplier)));
/** A second word about the same item adds to the first: the rate today, the free pieces tomorrow. */
export const addDeal = (d: Omit<Agreed, "at">, at = new Date()): boolean => change((b) => {
  const all = b.deals ?? [];
  const old = all.find((x) => x.state === "open" && about(x, d));
  const next: Deal = { ...d, rate: d.rate ?? old?.rate ?? null, buy: d.buy ?? old?.buy ?? null, free: d.free ?? old?.free ?? null, ordered: d.ordered ?? old?.ordered ?? null, id: old?.id ?? id(), at: at.toISOString(), state: "open" };
  return { ...b, deals: [next, ...all.filter((x) => x !== old)].slice(0, 200) };
});
export const dropDeal = (which: string) => change((b) => ({ ...b, deals: (b.deals ?? []).filter((d) => d.id !== which) }));

/** A rate for loose goods is for one kilo or litre, and for everything else for one piece. */
export function measureOfItem(book: Book, productId: string | null, item: string): Measure {
  const last = productId ? book.deliveries.flatMap((d) => d.items).find((i) => i.productId === productId) : null;
  if (last) return last.unit ?? "piece";
  if (!otherNames(item).length || sizeIn(item)) return "piece";
  return /oil|tel\b|milk|doodh|तेल|दूध/i.test(item) ? "litre" : "kg";
}

const PER: Record<Measure, [string, string]> = { piece: ["", ""], kg: ["किलो", "kilo"], litre: ["लीटर", "litre"] };
/** "118 rupaye, 10 par 1 free, 20 mangaye" */
export function terms(d: Pick<Agreed, "rate" | "buy" | "free" | "ordered" | "unit">): Line {
  const u = PER[d.unit ?? "piece"];
  const parts: Line[] = [
    ...(d.rate !== null ? [u[0] ? { hi: T`${d.rate} रुपये ${u[0]}`, show: `${rs(d.rate)} ${u[1]}` } : { hi: T`${d.rate} रुपये`, show: rs(d.rate) }] : []),
    ...(d.buy && d.free ? [{ hi: T`${d.buy} पर ${d.free} मुफ़्त`, show: `${d.buy} par ${d.free} free` }] : []),
    ...(d.ordered ? [u[0] ? { hi: T`${d.ordered} ${u[0]} मंगाए`, show: `${d.ordered} ${u[1]} mangaye` } : { hi: T`${d.ordered} मंगाए`, show: `${d.ordered} mangaye` }] : []),
  ];
  return { hi: J(parts.map((p) => p.hi)), show: parts.map((p) => p.show).join(", ") };
}
/** Sent to the supplier, so his own "haan" is in writing before the goods come. */
export const dealText = (d: Agreed) => `Namaste ${d.supplier}, aaj baat hui: ${d.item}, ${terms(d).show}. Sahi hai to "haan" likh dijiye.`;

const FREE = /^(free|muft|फ्री|मुफ्त|मुफ़्त)$/;
const ON = /^(par|pe|per|plus|on|ke|saath|with|पर|पे|प्लस|के|साथ)$/;
const MONEY = /^(rupaye|rupay|rupaya|rupees?|rs|रुपये|रुपए|रुपया)$/;
const RATE = /^(rate|bhaa?v|daam|dam|रेट|भाव|दाम)$/;
const IN = /^(mein|me|में|ka|का|ki|की)$/;
const BOX = /^(box|boxes|peti|carton|case|cases|dabb[ae]|पेटी|डब्ब[ाे]|बॉक्स|कार्टन)$/;
const COUNT = /^(piece|pieces|pcs|packets?|nag|पीस|पैकेट|नग)$/;

/**
 * The numbers in "Gupta ne Surf 118 bola, 20 mangaye, 10 par 1 free". `usual` is the last rate paid, used to tell a rate from a quantity.
 * Null when a number fits neither, so the owner is asked instead of the app guessing.
 */
export function termsIn(text: string, usual: number | null, { packSize, loose = false }: { packSize?: number; loose?: boolean } = {}): Pick<Agreed, "rate" | "buy" | "free" | "ordered"> | null {
  const all = words(text.replace(/₹\s*/g, " rs ").replace(/(\p{Nd}+)\s*\+\s*(\p{Nd}+)/gu, "$1 par $2 free ")).flatMap((w) => { const m = /^(\d+(?:\.\d+)?)(\p{L}[\p{L}\p{M}]*)$/u.exec(w); return m ? [m[1], m[2]] : [w]; });
  let nums: { n: number; from: number; to: number }[] = [];
  for (let i = 0; i < all.length;) { const x = readNumber(all, i); if (x) { nums.push({ n: x.value, from: i, to: i + x.used }); i += x.used; } else i++; }
  let buy: number | null = null, free: number | null = null;
  for (let k = 0; k + 1 < nums.length; k++) {
    const between = all.slice(nums[k].to, nums[k + 1].from), after = all.slice(nums[k + 1].to, nums[k + 1].to + 2);
    if (between.length && between.length <= 3 && between.every((w) => ON.test(w) || COUNT.test(w)) && after.some((w) => FREE.test(w))) { [buy, free] = [nums[k].n, nums[k + 1].n]; nums = nums.filter((_, i) => i !== k && i !== k + 1); break; }
  }
  if (!buy && all.some((w) => FREE.test(w))) return null;
  // "Surf 500 gram" and "41 rupaye 1 kilo" name a size. Only loose goods are ordered by weight.
  nums = nums.filter((x) => !(measureOf(all[x.to]) && (!loose || x.n === 1)));
  let rate: number | null = null, ordered: number | null = null;
  const near = (n: number) => usual !== null && n >= usual * 0.5 && n <= usual * 1.6;
  const rest: number[] = [];
  for (const x of nums) {
    const before = all[x.from - 1] ?? "", next = all[x.to] ?? "";
    if (rate === null && (MONEY.test(next) || MONEY.test(before) || RATE.test(before) || IN.test(next))) rate = x.n;
    else if (ordered === null && BOX.test(next)) { if (!packSize) return null; ordered = x.n * packSize; }
    else if (ordered === null && (COUNT.test(next) || measureOf(next))) ordered = x.n;
    else rest.push(x.n);
  }
  for (const n of rest.sort((a, b) => (usual === null ? 0 : Math.abs(a - usual) - Math.abs(b - usual)))) {
    if (rate === null && (near(n) || usual === null)) rate = n;
    else if (ordered === null && Number.isInteger(n)) ordered = n;
    else return null;
  }
  if (rate === null && buy === null && ordered === null) return null;
  return rate === 0 || ordered === 0 || buy === 0 || free === 0 ? null : { rate, buy, free, ordered };
}

export interface Fixed { [item: string]: number }
/** Closes what was agreed about the goods on this bill. Free pieces that did not come become a claim, so they are asked for again. */
export function settle(book: Book, bill: Bill, result: CheckResult, fixed: Fixed = {}): Pick<Book, "deals" | "claims"> {
  const claims: Claim[] = [];
  const deals = (book.deals ?? []).map((d) => {
    if (d.state !== "open" || !bill.supplier || !sameSupplier(d.supplier, bill.supplier)) return d;
    const l = result.lines.find((x) => x.billed !== null && isAbout(d, x.product as Product | null, x.item));
    if (!l) return d;
    const of = (kind: string) => result.findings.find((f) => f.kind === kind && f.item === l.item);
    const [dearer, gift] = [of("rate_deal"), of("free_deal")];
    if (gift) claims.push({ id: id(), at: new Date().toISOString(), supplier: d.supplier, productId: l.product?.id ?? l.item, item: l.item, pieces: Number(gift.evidence.missing), rupees: gift.rupees, kind: "free", state: "open", note: `${d.buy}+${d.free}` });
    const lost = Math.round(((dearer?.rupees ?? 0) + (gift?.rupees ?? 0)) * 100) / 100;
    return { ...d, bill: bill.number, ...(dearer || gift ? { state: "broken" as const, rupees: lost } : fixed[l.item] ? { state: "fixed" as const, rupees: fixed[l.item] } : { state: "kept" as const, rupees: null }) };
  });
  return { deals, claims: [...claims, ...(book.claims ?? [])].slice(0, 100) };
}
export const settleDeals = (bill: Bill, result: CheckResult, fixed: Fixed = {}) => change((b) => ({ ...b, ...settle(b, bill, result, fixed) }));

export interface Kept { kept: number; fixed: number; broken: number; saved: number }
/** How often one supplier's bill matched his word. */
export function keptBy(book: Book, supplier: string): Kept {
  const mine = (book.deals ?? []).filter((d) => sameSupplier(d.supplier, supplier));
  const n = (state: Deal["state"]) => mine.filter((d) => d.state === state);
  return { kept: n("kept").length, fixed: n("fixed").length, broken: n("broken").length, saved: Math.round(n("fixed").reduce((a, d) => a + (d.rupees ?? 0), 0) * 100) / 100 };
}

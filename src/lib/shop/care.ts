import type { Shop } from "@/lib/agent/tools";
import { sameSupplier, type Owed } from "@/lib/engine/check";
import { normalise } from "@/lib/engine/match";
import { ahead } from "./ahead";
import { change, dues, type Book, type Sale } from "./book";
import { addDays, between } from "./events";
import { expiring } from "./expiry";
import { insight } from "./insights";
import { costAt } from "./profit";
import { accounts, dayOf, saleTotal, stock } from "./till";

/** Things a shop loses money on because nobody kept a note: claims, unconfirmed UPI, missing goods, old customers, smaller packets, licence dates. */
const paise = (n: number) => Math.round(n * 100);
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();

export type ClaimKind = "expiry" | "damage" | "free";
/** Money or goods a supplier still owes the shop. "free" is an offer the salesman made by mouth. */
export interface Claim { id: string; at: string; supplier: string; productId: string; item: string; pieces: number; rupees: number | null; kind: ClaimKind; state: "open" | "asked" | "got"; note?: string; /** The day these goods came. */ came?: string; /** A small photo, kept on this phone until the claim is settled. */ photo?: string }
type NewClaim = Omit<Claim, "id" | "at" | "state">;
/** Phone storage is small, so only the newest claims keep their photo. */
const PHOTOS = 10;
export const addClaim = (c: NewClaim) => change((b) => {
  const came = c.came ?? (c.kind === "free" ? dayOf(new Date()) : dayOf(broughtBy(b, c.productId)?.at ?? new Date()));
  return { ...b, claims: [{ ...c, came, id: id(), at: now(), state: "open" as const }, ...(b.claims ?? [])].slice(0, 100).map((x, i) => (i < PHOTOS || !x.photo ? x : { ...x, photo: undefined })) };
});
export const setClaims = (which: string[], state: Claim["state"]) => change((b) => ({ ...b, claims: (b.claims ?? []).map((c) => (which.includes(c.id) ? { ...c, state, ...(state === "got" ? { photo: undefined } : {}) } : c)) }));
export const setClaim = (which: string, state: Claim["state"]) => setClaims([which], state);
export const openClaims = (book: Book, supplier?: string | null) => (book.claims ?? []).filter((c) => c.state !== "got" && (!supplier || sameSupplier(c.supplier, supplier)));
/** What can be taken off the next bill from this supplier. A claim with no known price cannot. */
export const owedBy = (book: Book, supplier: string | null): Owed[] => (supplier ? openClaims(book, supplier) : []).flatMap((c) => (c.rupees ? [{ id: c.id, productId: c.productId, item: c.item, pieces: c.pieces, rupees: c.rupees }] : []));

/** Days a supplier gives to report bad goods, as he told the owner. There is no usual figure, so none is assumed. */
export const claimDays = (book: Book, supplier: string) => Object.entries(book.claimDays ?? {}).find(([s]) => sameSupplier(s, supplier))?.[1] ?? null;
export const setClaimDays = (supplier: string, days: number | null) => change((b) => ({ ...b, claimDays: Object.fromEntries([...Object.entries(b.claimDays ?? {}).filter(([s]) => !sameSupplier(s, supplier)), ...(days ? [[supplier, days]] : [])]) }));
/** The last day to tell the supplier, when his rule is known. */
export function lastDay(book: Book, c: Pick<Claim, "supplier" | "came">): string | null {
  const days = claimDays(book, c.supplier);
  return days === null || !c.came ? null : addDays(c.came, days);
}
/** Claims nobody has told the supplier about yet, the most urgent first. */
export const closing = (shop: Pick<Shop, "book" | "now">) => openClaims(shop.book).flatMap((claim) => {
  const by = claim.state === "open" ? lastDay(shop.book, claim) : null;
  return by ? [{ claim, by, days: between(dayOf(shop.now), by) }] : [];
}).sort((a, b) => a.days - b.days);
/** Who brought this item last, so a claim goes to the right place. */
export const broughtBy = (book: Book, productId: string) => [...book.deliveries].sort((a, b) => b.at.localeCompare(a.at)).find((d) => !d.opening && d.items.some((i) => i.productId === productId && i.pieces > 0)) ?? null;
/** Goods that will not sell before their date and are not claimed yet. */
export function canClaim(shop: Shop): NewClaim[] {
  return expiring(shop.book, shop.products, shop.model, shop.now).filter((e) => e.days <= 30 && e.left).flatMap((e) => {
    const from = broughtBy(shop.book, e.productId);
    if (!from || (shop.book.claims ?? []).some((c) => c.productId === e.productId && c.kind === "expiry" && (c.state !== "got" || c.note === e.date))) return [];
    const cost = costAt(shop.book, e.productId, shop.now.toISOString());
    return [{ supplier: from.supplier, productId: e.productId, item: e.item, pieces: e.left!, rupees: cost === null ? null : (paise(cost) * e.left!) / 100, kind: "expiry" as const, note: e.date }];
  });
}
export const claimText = (c: Pick<Claim, "supplier" | "item" | "pieces" | "kind" | "note">) => `Namaste ${c.supplier}, ${c.kind === "free" ? `${c.item} par ${c.note} ki scheme bataayi thi. ${c.pieces} free piece abhi nahi mile.` : c.kind === "damage" ? `${c.item} ke ${c.pieces} piece kharab nikle.` : `${c.item} ke ${c.pieces} piece ${c.note} se pehle nahi bikenge.`} Kripya badal dijiye ya agle bill mein ghata dijiye. Dhanyavaad.`;

/** UPI sales of the last two days that nobody has marked as received. A screenshot is never judged. */
export const unconfirmed = (shop: Shop): Sale[] => (shop.book.sales ?? []).filter((s) => s.pay === "upi" && !s.sample && !shop.book.upiOk?.includes(s.id) && dayOf(s.at) >= addDays(dayOf(shop.now), -1));
export const confirmUpi = (ids: string[]) => change((b) => ({ ...b, upiOk: [...ids, ...(b.upiOk ?? [])].slice(0, 400) }));

/** A shelf count that did not match the book. The cause is not known, and nobody is named. */
export interface Gap { at: string; productId: string; expected: number; counted: number }
export interface Loss { productId: string; item: string; missing: number; rupees: number | null }
export function losses(shop: Shop, days = 30): Loss[] {
  const from = addDays(dayOf(shop.now), -days);
  const by = new Map<string, number>();
  for (const g of shop.book.gaps ?? []) if (dayOf(g.at) >= from) by.set(g.productId, (by.get(g.productId) ?? 0) + g.expected - g.counted);
  return [...by].filter(([, n]) => n > 0).flatMap(([productId, missing]) => { const p = shop.products.find((x) => x.id === productId); const cost = costAt(shop.book, productId, shop.now.toISOString()); return p ? [{ productId, item: p.name, missing, rupees: cost === null ? null : (paise(cost) * missing) / 100 }] : []; }).sort((a, b) => (b.rupees ?? 0) - (a.rupees ?? 0));
}
export interface Check { productId: string; item: string; expected: number; worth: number; days: number }
/** The five shelves most worth counting today: value on the shelf, how long since the last count, and past gaps. */
export function countToday(shop: Shop): Check[] {
  const gap = new Map(losses(shop, 90).map((l) => [l.productId, l.missing]));
  return stock(shop.book, shop.products).filter((s) => s.pieces > 0).map((s) => {
    const p = shop.products.find((x) => x.id === s.productId)!;
    const worth = Math.round(s.pieces * (costAt(shop.book, s.productId, shop.now.toISOString()) ?? p.price ?? 0));
    const days = Math.max(0, between(dayOf(s.countedAt), dayOf(shop.now)));
    return { productId: s.productId, item: s.item, expected: s.pieces, worth, days, score: worth * (1 + days / 7) * (1 + (gap.get(s.productId) ?? 0) / 5) };
  }).filter((x) => x.days > 0).sort((a, b) => b.score - a.score).slice(0, 5).map(({ productId, item, expected, worth, days }) => ({ productId, item, expected, worth, days }));
}

export interface Away { customer: string; every: number; days: number; last: string; usual: string | null }
/** People with a name in the book who came regularly and have now stayed away twice as long as usual. */
export function away(shop: Shop): Away[] {
  const visits = new Map<string, { name: string; days: Set<string>; items: Map<string, number> }>();
  const add = (customer: string, at: string, items: string[] = []) => { const k = normalise(customer); const v = visits.get(k) ?? { name: customer, days: new Set<string>(), items: new Map() }; v.days.add(dayOf(at)); for (const i of items) v.items.set(i, (v.items.get(i) ?? 0) + 1); visits.set(k, v); };
  for (const s of shop.book.sales ?? []) if (s.customer) add(s.customer, s.at, s.lines.map((l) => l.item));
  for (const c of shop.book.credits ?? []) add(c.customer, c.at);
  return [...visits.values()].flatMap((v) => {
    const d = [...v.days].sort();
    if (d.length < 4) return [];
    const gaps = d.slice(1).map((x, i) => between(d[i], x)).sort((a, b) => a - b);
    const every = gaps[Math.floor(gaps.length / 2)];
    const days = between(d.at(-1)!, dayOf(shop.now));
    return days > Math.max(7, every * 2) && days <= 60 ? [{ customer: v.name, every, days, last: d.at(-1)!, usual: [...v.items].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }] : [];
  }).sort((a, b) => a.days / a.every - b.days / b.every).reverse();
}

/** Grams in the packet and its MRP, noted when stock arrives, to catch a packet that shrank at the same price. */
export interface Pack { at: string; productId: string; grams: number; mrp: number }
export const addPack = (productId: string, grams: number, mrp: number) => change((b) => ({ ...b, packs: [...(b.packs ?? []), { at: now(), productId, grams, mrp }].slice(-200) }));
export interface Shrunk { productId: string; item: string; from: Pack; to: Pack; /** How much dearer each gram became, in percent. */ dearer: number }
export function shrunk(shop: Shop): Shrunk[] {
  return shop.products.flatMap((p) => {
    const mine = (shop.book.packs ?? []).filter((x) => x.productId === p.id);
    const [from, to] = [mine.at(-2), mine.at(-1)];
    if (!from || !to) return [];
    const dearer = Math.round(((to.mrp / to.grams) / (from.mrp / from.grams) - 1) * 1000) / 10;
    return dearer > 0 ? [{ productId: p.id, item: p.name, from, to, dearer }] : [];
  });
}

/** A licence, a scale stamp or insurance: only a name and a last date, never its number. */
export interface Paper { id: string; name: string; until: string }
export const addPaper = (name: string, until: string) => change((b) => ({ ...b, papers: [...(b.papers ?? []), { id: id(), name, until }] }));
export const removePaper = (which: string) => change((b) => ({ ...b, papers: (b.papers ?? []).filter((p) => p.id !== which) }));
export const papersDue = (shop: Shop) => (shop.book.papers ?? []).map((p) => ({ ...p, days: between(dayOf(shop.now), p.until) })).sort((a, b) => a.days - b.days);

/**
 * How many to buy of something that is thrown away at night, such as milk or bread. Buying one more is worth it
 * while the chance of selling it is above loss / (margin + loss), so the answer is that slice of past days.
 */
export function freshOrder(sold: number[], cost: number, price: number, back = 0): { order: number; usual: number; most: number; chance: number } | null {
  const loss = cost - back;
  if (sold.length < 4 || price <= cost || loss <= 0) return null;
  const chance = (price - cost) / (price - cost + loss);
  const all = [...sold].sort((a, b) => a - b);
  return { order: all[Math.min(all.length - 1, Math.max(0, Math.ceil(chance * all.length) - 1))], usual: Math.round(all.reduce((a, b) => a + b, 0) / all.length), most: all.at(-1)!, chance: Math.round(chance * 100) };
}

export interface RecordPage { from: string; to: string; sales: number; profit: number; covered: number; lend: number; owe: number; daysWritten: number; days: number; billsKept: number; repaid: number | null }
/** One page of the shop's own record, to show a bank. It is not a credit score. */
export function recordPage(shop: Shop): RecordPage {
  const i = insight(shop, 90);
  const written = new Set((shop.book.sales ?? []).map((s) => dayOf(s.at)).filter((d) => d >= i.from && d <= i.to));
  const took = (shop.book.credits ?? []).filter((c) => c.amount > 0).reduce((n, c) => n + c.amount, 0);
  const open = accounts(shop.book).reduce((n, a) => n + Math.max(0, a.amount), 0);
  return { from: i.from, to: i.to, sales: i.sales, profit: i.profit, covered: i.covered, lend: i.lend, owe: dues(shop.book).reduce((n, d) => n + d.amount, 0), daysWritten: written.size, days: 90, billsKept: i.checked, repaid: took ? Math.round(((took - open) / took) * 100) : null };
}
export function recordText(shop: Shop): string {
  const r = recordPage(shop); const rs = (n: number) => `Rs ${Math.round(n).toLocaleString("en-IN")}`;
  return [`${shop.book.own?.name ?? "Namoona dukaan (sample)"}`, `Record: ${r.from} to ${r.to}`, `Written sales: ${rs(r.sales)}`, `Gross profit on items with a bill: ${rs(r.profit)} (covers ${rs(r.covered)} of sales)`, `Customers owe the shop: ${rs(r.lend)}`, `Shop owes suppliers: ${rs(r.owe)}`, `Days with sales written: ${r.daysWritten} of ${r.days}`, `Supplier bills checked: ${r.billsKept}`, r.repaid === null ? "" : `Customer credit repaid: ${r.repaid}%`, "Made from the owner's own entries. Not audited and not a credit score."].filter(Boolean).join("\n");
}

/** Sales so far today against what this hour usually brings. Silent early in the day and without two weeks of history. */
export function todaySoFar(shop: Shop): { now: number; usual: number; percent: number } | null {
  const today = dayOf(shop.now);
  const clock = (at: string | Date) => new Date(new Date(at).getTime() + 5.5 * 3_600_000).toISOString().slice(11, 16);
  const past = [7, 14, 21, 28].map((n) => addDays(today, -n));
  const sum = (day: string) => (shop.book.sales ?? []).filter((s) => dayOf(s.at) === day && clock(s.at) <= clock(shop.now)).reduce((n, s) => n + saleTotal(s), 0);
  const list = past.map(sum).filter((n) => n > 0);
  if (list.length < 2) return null;
  const usual = Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  const mine = sum(today);
  return usual >= 200 ? { now: mine, usual, percent: Math.round((mine / usual - 1) * 100) } : null;
}
/** Money on the shelf in goods that spoil without power. The owner says which goods and how long is safe; the app never calls food safe. */
export const coldStock = (shop: Shop, ids: string[]) => ahead(shop, 1).filter((a) => ids.includes(a.productId)).map((a) => ({ productId: a.productId, item: a.item, pieces: a.have, worth: Math.round(a.have * (a.cost ?? a.price ?? 0)) })).sort((x, y) => y.worth - x.worth);

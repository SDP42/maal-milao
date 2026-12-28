import { normalise } from "@/lib/engine/match";
import type { Bill, CheckResult, FindingKind, Measure, PastRate, Product } from "@/lib/engine/types";
import type { LangId } from "@/lib/i18n/langs";
import type { Claim, Gap, Pack, Paper } from "./care";
import type { Deal } from "./deals";
import type { Plan } from "./events";
import { onRehearse, rehearsing } from "@/lib/story/rehearse";
import { PAST_BILLS, PAST_PAID, pastSales } from "./history";
import { upToNow } from "./busy";
import { PRODUCTS } from "./sample";

export interface Item { productId: string | null; item: string; pieces: number; rate: number | null; /** Left out for pieces. */ unit?: Measure }
export interface Issue { kind: FindingKind; item: string; rupees: number | null; missing: number | null }
export interface Delivery {
  id: string;
  /** When it was checked. */
  at: string;
  supplier: string;
  billNumber: string | null;
  billDate: string | null;
  billTotal: number | null;
  agreed: number;
  /** Null when the bill does not print any credit days. */
  due: string | null;
  items: Item[];
  issues: Issue[];
  /** Small copy of the bill photo, kept as proof on this phone. */
  photo: string | null;
  sample?: boolean;
  /** Written while setting up the shop: what the owner said, not goods that came. */
  opening?: boolean;
}
export interface Payment { id: string; deliveryId: string; at: string; amount: number }
/** The owner said this item is finished. It clears when more arrives. */
export interface Finished { item: string; productId: string | null; at: string }
export type Pay = "cash" | "upi" | "khata";
export interface SaleLine { productId: string; item: string; pieces: number; price: number }
export interface Sale { id: string; at: string; lines: SaleLine[]; pay: Pay; customer: string | null; sample?: boolean }
/** Customer credit. A positive amount was taken on credit, a negative one was paid back. */
export interface Credit { id: string; at: string; customer: string; amount: number; saleId: string | null; sample?: boolean }
/** The last time someone counted this shelf. Stock is worked out from here. */
export interface ShelfCount { productId: string; pieces: number; at: string }
export interface CashCount { id: string; at: string; expected: number; counted: number }
/** A lot with a printed date. `pieces` is null when it covers everything on the shelf. */
export interface Lot { id: string; productId: string; date: string; pieces: number | null; sample?: boolean }
/** An automation that ran, with what each step really did. */
export interface Run { id: string; at: string; job: string; name: string; state: "done" | "stopped"; lines: { name: string; state: "done" | "left" | "failed"; result: string }[] }
/** What someone outside the shop said when Munshi spoke to them on a real call. */
export interface Talk { id: string; at: string; kind: string; to: string; about: string; result: "yes" | "no" | "later" | "unclear" | "stop"; by: string | null; amount: number | null; words: string; done?: boolean }
/** A real shop, set up by its owner. Without it the book is the sample shop. */
/** Something a customer asked for and did not get. */
export interface Missed { at: string; productId: string | null; item: string }
export interface Own { name: string; products: Product[]; since: string }
export interface Book { own?: Own; deliveries: Delivery[]; payments: Payment[]; finished: Finished[]; sales?: Sale[]; credits?: Credit[]; shelf?: ShelfCount[]; cash?: CashCount[]; prices?: Record<string, number>; expiry?: Lot[]; /** Customer orders already handed over or refused. */ closed?: string[]; runs?: Run[]; plan?: Plan; claims?: Claim[]; /** Days each supplier gives to report bad goods. */ claimDays?: Record<string, number>; /** What suppliers promised by mouth. */ deals?: Deal[]; /** The language each supplier's man understands. */ tongues?: Record<string, LangId>; upiOk?: string[]; gaps?: Gap[]; packs?: Pack[]; papers?: Paper[]; talks?: Talk[]; missed?: Missed[] }

export const SAMPLE_BOOK: Book = {
  deliveries: [
    {
      id: "sample-st-412", at: "2026-12-18T05:30:00.000Z", supplier: "Shree Traders", billNumber: "ST-412", billDate: "2026-12-18", billTotal: 1224, agreed: 1200, due: "2026-12-26", photo: null, sample: true,
      items: [{ productId: "tata-salt", item: "Tata Salt 1kg", pieces: 24, rate: 24 }, { productId: "colgate", item: "Colgate 100g", pieces: 12, rate: 52 }],
      issues: [{ kind: "short", item: "Tata Salt 1kg", rupees: 24, missing: 1 }],
    },
    {
      id: "sample-ga-1182", at: "2026-12-10T06:10:00.000Z", supplier: "Gupta Agency", billNumber: "GA-1182", billDate: "2026-12-10", billTotal: 1992, agreed: 1992, due: "2026-12-17", photo: null, sample: true,
      items: [{ productId: "surf", item: "Surf 1kg", pieces: 10, rate: 120 }, { productId: "maggi", item: "Maggi 70g", pieces: 48, rate: 12 }, { productId: "parle", item: "Parle-G 80g", pieces: 24, rate: 9 }],
      issues: [],
    },
  ],
  payments: [{ id: "sample-pay-1", deliveryId: "sample-ga-1182", at: "2026-12-16T09:00:00.000Z", amount: 1992 }],
  finished: [{ item: "Colgate 100g", productId: "colgate", at: "2026-12-23T14:00:00.000Z" }],
  shelf: ([["surf", 21], ["maggi", 168], ["parle", 130], ["tata-salt", 52], ["colgate", 0], ["lifebuoy", 64], ["oil", 10]] as const).map(([productId, pieces]) => ({ productId, pieces, at: "2026-12-23T15:30:00.000Z" })),
  credits: [
    { id: "sample-k1", at: "2026-12-12T07:00:00.000Z", customer: "Ramesh", amount: 340, saleId: null, sample: true },
    { id: "sample-k2", at: "2026-12-20T11:00:00.000Z", customer: "Ramesh", amount: -100, saleId: null, sample: true },
    { id: "sample-k3", at: "2026-12-21T13:20:00.000Z", customer: "Sunita", amount: 156, saleId: null, sample: true },
  ],
  sales: [], cash: [], closed: [],
  expiry: [{ id: "sample-e1", productId: "parle", date: "2026-12-29", pieces: null, sample: true }, { id: "sample-e2", productId: "lifebuoy", date: "2027-09-30", pieces: null, sample: true }],
};

/** A made-up regular who always paid back and has not come lately. His balance is zero. */
const IMRAN: Credit[] = ["2026-11-20", "2026-11-24", "2026-11-28", "2026-12-02", "2026-12-06", "2026-12-10"].flatMap((d, i) => [{ id: `past-i${i}a`, at: `${d}T12:00:00.000Z`, customer: "Imran", amount: 120, saleId: null, sample: true }, { id: `past-i${i}b`, at: `${d}T12:30:00.000Z`, customer: "Imran", amount: -120, saleId: null, sample: true }]);
/** What the sample shop opens with: the small book above plus six made-up weeks. */
export const DEMO_BOOK: Book = { ...SAMPLE_BOOK, deliveries: [...SAMPLE_BOOK.deliveries, ...PAST_BILLS], payments: [...SAMPLE_BOOK.payments, ...PAST_PAID], sales: pastSales(), credits: [...IMRAN, ...SAMPLE_BOOK.credits!], plan: { cash: 1500, spend: 600 } };
/** Rates the owner told us, when no bill or supplier was named. */
export const TOLD = "Shuruaati hisaab";
export const catalogue = (book: Book): Product[] => book.own?.products ?? PRODUCTS;
/** Real suppliers only. */
export const suppliersOf = (book: Book) => [...new Set(book.deliveries.map((d) => d.supplier))].filter((s) => s !== TOLD);

const paise = (n: number) => Math.round(n * 100);
const sameSupplier = (a: string, b: string) => normalise(a) === normalise(b);

export function owed(book: Book, delivery: Delivery): number {
  const paid = book.payments.filter((p) => p.deliveryId === delivery.id).reduce((n, p) => n + paise(p.amount), 0);
  return Math.max(0, paise(delivery.agreed) - paid) / 100;
}

export interface Due { supplier: string; amount: number; next: string | null; deliveries: Delivery[] }

export function dues(book: Book): Due[] {
  const all: Due[] = [];
  for (const d of book.deliveries) {
    const amount = owed(book, d);
    if (!amount) continue;
    let row = all.find((r) => sameSupplier(r.supplier, d.supplier));
    if (!row) all.push((row = { supplier: d.supplier, amount: 0, next: null, deliveries: [] }));
    row.amount = (paise(row.amount) + paise(amount)) / 100;
    row.deliveries.push(d);
    if (d.due && (!row.next || d.due < row.next)) row.next = d.due;
  }
  return all.sort((a, b) => (a.next ?? "9").localeCompare(b.next ?? "9"));
}

export function pastRates(book: Book): PastRate[] {
  return book.deliveries.flatMap((d) => d.items.filter((i) => i.productId && i.rate !== null).map((i) => ({
    productId: i.productId!, supplier: d.supplier, rate: i.rate!, date: d.billDate ?? d.at.slice(0, 10), billNumber: d.billNumber ?? "", ...(d.supplier === TOLD ? { told: true } : {}), ...(i.unit ? { unit: i.unit } : {}),
  })));
}

export interface Incoming { item: string; productId: string | null; pieces: number; unit?: Measure; at: string; supplier: string; deliveryId: string; finished: boolean }

/** The last arrival of each item. It is not a stock count, because counter sales are not recorded. */
export function incoming(book: Book): Incoming[] {
  const latest = new Map<string, Incoming>();
  for (const d of [...book.deliveries].sort((a, b) => a.at.localeCompare(b.at))) for (const i of d.items) {
    if (i.pieces <= 0) continue;
    const key = i.productId ?? normalise(i.item);
    const done = book.finished.some((f) => (f.productId ?? normalise(f.item)) === key && f.at > d.at);
    latest.set(key, { item: i.item, productId: i.productId, pieces: i.pieces, ...(i.unit ? { unit: i.unit } : {}), at: d.at, supplier: d.supplier, deliveryId: d.id, finished: done });
  }
  return [...latest.values()].sort((a, b) => Number(b.finished) - Number(a.finished) || b.at.localeCompare(a.at));
}

export const alreadySaved = (book: Book, bill: Bill) =>
  !!bill.number && !!bill.supplier && book.deliveries.some((d) => !!d.billNumber && normalise(d.billNumber) === normalise(bill.number!) && sameSupplier(d.supplier, bill.supplier!));

export function makeDelivery(bill: Bill, result: CheckResult, photo: string | null, now = new Date()): Delivery {
  let due: string | null = null;
  if (bill.creditDays != null && bill.date && !Number.isNaN(Date.parse(bill.date))) {
    const day = new Date(`${bill.date}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() + bill.creditDays);
    due = day.toISOString().slice(0, 10);
  }
  return {
    id: crypto.randomUUID(), at: now.toISOString(), supplier: bill.supplier ?? "Supplier", billNumber: bill.number, billDate: bill.date,
    billTotal: bill.total, agreed: result.payable ?? 0, due, photo,
    items: result.lines.filter((l) => l.counted !== null).map((l) => ({ productId: l.product?.id ?? null, item: l.item, pieces: l.counted! - (l.back ?? 0), rate: l.rate, ...(l.unit === "piece" ? {} : { unit: l.unit }) })),
    issues: result.findings.map((f) => ({ kind: f.kind, item: f.item, rupees: f.rupees, missing: f.kind === "short" ? Number(f.evidence.missing) : null })),
  };
}

/* Browser storage. One small store, so every open screen stays in step. */
const KEY = "maal-milao-book-v4";
const OWN = "maal-milao-own-v1";
const WHICH = "maal-milao-which";
export type Which = "sample" | "own";
export const hasOwn = () => { try { return !!localStorage.getItem(OWN); } catch { return false; } };
/** Which of the two shops is open on this phone. */
export const which = (): Which => { if (rehearsing()) return "sample"; try { return localStorage.getItem(WHICH) === "own" && hasOwn() ? "own" : "sample"; } catch { return "sample"; } };
const keyNow = () => (which() === "own" ? OWN : KEY);
let cache: Book | null = null;
const listeners = new Set<() => void>();

export function getBook(): Book {
  if (cache) return cache;
  if (rehearsing()) return (cache = DEMO_BOOK);
  try {
    const raw = localStorage.getItem(keyNow());
    if (raw) return (cache = upToNow(JSON.parse(raw) as Book));
  } catch { /* unreadable storage falls back to the sample */ }
  return (cache = upToNow(DEMO_BOOK));
}
export const getServerBook = () => DEMO_BOOK;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  const other = (e: StorageEvent) => { if (e.key === KEY || e.key === OWN || e.key === WHICH) { cache = null; listener(); } };
  addEventListener("storage", other);
  return () => { listeners.delete(listener); removeEventListener("storage", other); };
}

/** Returns false when the phone refuses to store it, and changes nothing. */
export function change(edit: (book: Book) => Book): boolean {
  const next = edit(getBook());
  if (!rehearsing()) try { localStorage.setItem(keyNow(), JSON.stringify(next)); } catch { return false; }
  cache = next;
  listeners.forEach((l) => l());
  return true;
}

/** A shop's own list grows from its bills. An item with a printed rate that is not on the list yet joins it, without a selling price. */
export function learn(book: Book, d: Delivery): { book: Book; delivery: Delivery } {
  if (!book.own) return { book, delivery: d };
  const fresh: Product[] = [];
  const items = d.items.map((i) => {
    if (i.productId || i.rate === null) return i;
    const id = `bill-${d.id}-${fresh.length}`;
    fresh.push({ id, name: i.item, aliases: [], color: "#1f5fd0", shape: "box" });
    return { ...i, productId: id };
  });
  return { book: { ...book, own: { ...book.own, products: [...book.own.products, ...fresh] } }, delivery: { ...d, items } };
}
export const addDelivery = (d: Delivery) =>
  // Only the newest photos are kept, because phone storage is small.
  change((old) => {
    const { book: b, delivery } = learn(old, d);
    return { ...b, deliveries: [{ ...delivery, supplier: b.deliveries.find((x) => sameSupplier(x.supplier, d.supplier))?.supplier ?? d.supplier }, ...b.deliveries].map((x, i) => (i < 25 ? x : { ...x, photo: null })) };
  });
export const undoPay = (deliveryId: string) => change((b) => {
  const last = b.payments.findLast((p) => p.deliveryId === deliveryId);
  return { ...b, payments: b.payments.filter((p) => p !== last) };
});
export const pay = (d: Delivery) => change((b) => {
  const amount = owed(b, d);
  return amount ? { ...b, payments: [...b.payments, { id: crypto.randomUUID(), deliveryId: d.id, at: new Date().toISOString(), amount }] } : b;
});
export const setFinished = (i: Incoming, on: boolean) => change((b) => {
  const key = i.productId ?? normalise(i.item);
  const rest = b.finished.filter((f) => (f.productId ?? normalise(f.item)) !== key);
  return { ...b, finished: on ? [...rest, { item: i.item, productId: i.productId, at: new Date().toISOString() }] : rest };
});
export const resetBook = () => which() === "sample" && change(() => upToNow(DEMO_BOOK));
const tell = () => { cache = null; listeners.forEach((l) => l()); };
onRehearse(tell);
/** Saves the owner's shop and opens it. The sample shop stays as it was. */
export function openOwn(book: Book): boolean {
  try { localStorage.setItem(OWN, JSON.stringify(book)); localStorage.setItem(WHICH, "own"); } catch { return false; }
  tell();
  return true;
}
export function switchShop(to: Which) { try { localStorage.setItem(WHICH, to); } catch { return; } tell(); }
export function readOwn(): Book | null { try { return JSON.parse(localStorage.getItem(OWN) ?? "null") as Book | null; } catch { return null; } }

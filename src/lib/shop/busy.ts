import type { Book, Credit, Delivery, Pay, Payment, Sale } from "./book";
import type { CustomerOrder, Post } from "./inbox";
import { salesOn } from "./history";
import { LAST_DAY } from "@/lib/ml/sampleSales";
import { PRODUCTS } from "./sample";
import { accounts, dayOf, saleTotal, stock } from "./till";

const DAY = 86_400_000;
/** Longest stretch of made-up days added at once. */
const MOST = 60;
const REGULAR = "Meena";
/** One made-up trading day, basket by basket. Colgate is left out because the sample shop has run out of it. */
const BASKETS: [Pay, Record<string, number>][] = [
  ["cash", { parle: 2, maggi: 2 }], ["upi", { "tata-salt": 1, oil: 1 }], ["cash", { maggi: 4 }], ["upi", { surf: 1, lifebuoy: 2 }], ["cash", { parle: 5 }],
  ["khata", { oil: 1, maggi: 3 }], ["upi", { maggi: 6, parle: 2 }], ["cash", { lifebuoy: 1, "tata-salt": 1 }], ["cash", { surf: 1 }], ["upi", { oil: 1, surf: 1 }],
  ["cash", { surf: 2, "tata-salt": 1 }], ["upi", { oil: 2, parle: 5 }], ["cash", { maggi: 6, lifebuoy: 2 }], ["cash", { oil: 1, maggi: 4 }], ["upi", { surf: 1, oil: 1, parle: 3 }],
  ["cash", { parle: 3 }], ["upi", { maggi: 5, lifebuoy: 1 }], ["cash", { "tata-salt": 2, parle: 2 }], ["upi", { surf: 1, maggi: 2 }], ["cash", { oil: 1, parle: 4 }], ["upi", { lifebuoy: 2, maggi: 3 }],
];

/** Midnight in India at the start of that day. */
const midnight = (day: string) => Date.parse(`${day}T00:00:00+05:30`);

/** Today's sales, spread from opening time until a moment ago, so none of them lies in the future. */
function todaySales(now: Date): Sale[] {
  const day = dayOf(now);
  const open = midnight(day) + 7 * 3_600_000;
  // Before 8 in the morning the day has hardly begun, so the hours since midnight are used.
  const start = now.getTime() - open > 3_600_000 ? open : midnight(day);
  const turn = Math.round(midnight(day) / DAY);
  const list = BASKETS.filter((_, n) => BASKETS[n][0] === "khata" || (n + turn) % 7 !== 0);
  return list.map(([pay, goods], n) => ({
    id: `today-${day}-${n}`, at: new Date(start + ((now.getTime() - start) * (n + 0.5)) / list.length).toISOString(), pay, customer: pay === "khata" ? REGULAR : null, sample: true,
    lines: PRODUCTS.filter((p) => goods[p.id]).map((p) => ({ productId: p.id, item: p.name, pieces: goods[p.id], price: p.price! })),
  }));
}

const OIL = "Mahavir Agency";
const nameOf = (id: string) => PRODUCTS.find((p) => p.id === id)!.name;
/** A third made-up supplier, who brings the oil and soap, so their profit is known too. The last bill is half paid. */
function oilAndSoap(now: Date): { deliveries: Delivery[]; payments: Payment[] } {
  const back = (n: number) => dayOf(new Date(now.getTime() - n * DAY));
  const bill = (n: number, date: string, oil: number, soap: number, rate: number, issues: Delivery["issues"], due: string | null): Delivery => {
    const agreed = oil * rate + soap * 30;
    return { id: `past-MA-${n}`, at: `${date}T05:45:00.000Z`, supplier: OIL, billNumber: `MA-${n}`, billDate: date, billTotal: agreed + issues.reduce((a, i) => a + (i.kind === "short" ? i.rupees ?? 0 : 0), 0), agreed, due, photo: null, sample: true, issues,
      items: [{ productId: "oil", item: nameOf("oil"), pieces: oil, rate }, { productId: "lifebuoy", item: nameOf("lifebuoy"), pieces: soap, rate: 30 }] };
  };
  const deliveries = [
    bill(131, back(3), 58, 48, 146, [{ kind: "rate_up", item: nameOf("oil"), rupees: 116, missing: null }], back(-5)),
    bill(118, back(17), 70, 96, 144, [{ kind: "short", item: nameOf("oil"), rupees: 288, missing: 2 }], null),
    bill(96, "2026-11-05", 120, 144, 144, [], null),
  ];
  return { deliveries, payments: deliveries.map((d, k) => ({ id: `${d.id}-paid`, deliveryId: d.id, at: d.at, amount: k ? d.agreed : 6000 })) };
}

/** The rest of a shop in use: yesterday's closing, a claim, a promise that was kept, licences and what customers asked for. */
function around(book: Book, sales: Sale[], now: Date): Partial<Book> {
  if (book.deliveries.some((d) => d.id === "past-MA-131")) return {};
  const back = (n: number) => dayOf(new Date(now.getTime() - n * DAY));
  const y = back(1);
  const closed = `${y}T16:00:00.000Z`;
  const sold = (pay?: Pay) => sales.filter((s) => dayOf(s.at) === y && (!pay || s.pay === pay)).reduce((n, s) => n + saleTotal(s), 0);
  const cash = 500 + sold("cash");
  const { deliveries, payments } = oilAndSoap(now);
  const agreed = { supplier: OIL, productId: "oil", item: nameOf("oil"), rate: 146, buy: null, free: null, ordered: null };
  return {
    deliveries: [...deliveries, ...book.deliveries], payments: [...book.payments, ...payments],
    cash: [...(book.cash ?? []), { id: "past-cash", at: closed, expected: cash, counted: cash - 10 }],
    runs: [...(book.runs ?? []), { id: "past-run", at: closed, job: "close_day", name: "Dukaan band karo", state: "done", lines: [{ name: "Aaj ki bikri jodna", state: "done", result: `₹${sold().toLocaleString("en-IN")}` }, { name: "Galla dekhna", state: "done", result: "₹10 ka farak" }, { name: "Hisaab taiyar karna", state: "done", result: "Taiyar" }] }],
    claims: [...(book.claims ?? []), { id: "past-claim", at: `${back(2)}T06:00:00.000Z`, supplier: OIL, productId: "lifebuoy", item: nameOf("lifebuoy"), pieces: 4, rupees: 120, kind: "damage", state: "asked", came: back(3) }],
    claimDays: { [OIL]: 7, ...book.claimDays },
    deals: [...(book.deals ?? []), { ...agreed, id: "past-deal", at: `${back(5)}T06:00:00.000Z`, state: "kept", bill: "MA-131", rupees: null }],
    papers: [...(book.papers ?? []), { id: "past-paper-1", name: "FSSAI licence", until: back(-38) }, { id: "past-paper-2", name: "Dukaan licence", until: back(-120) }],
    missed: [...(book.missed ?? []), ...[1, 2, 4].map((n) => ({ at: `${back(n)}T11:00:00.000Z`, productId: "colgate", item: nameOf("colgate") }))],
  };
}

/** Two made-up customer orders waiting in the sample shop. They come back each day. */
export function sampleOrders(now: Date): Post<CustomerOrder>[] {
  const ago = (min: number) => new Date(Math.max(midnight(dayOf(now)), now.getTime() - min * 60_000)).toISOString();
  return [
    { id: `sample-order-${dayOf(now)}-1`, at: ago(12), body: { name: "Kavita", lines: [{ item: nameOf("maggi"), pieces: 6 }, { item: nameOf("oil"), pieces: 1 }] } },
    { id: `sample-order-${dayOf(now)}-2`, at: ago(35), body: { name: "Arjun", lines: [{ item: nameOf("parle"), pieces: 5 }, { item: nameOf("surf"), pieces: 1 }] } },
  ];
}

/**
 * Keeps the sample shop trading up to this moment: whole days since its last one, then today so far.
 * Everything added is made up and marked sample. An owner's own shop is never touched.
 * What is on the shelf stays the same, as if it had been counted this morning.
 */
export function upToNow(book: Book, now = new Date()): Book {
  const today = dayOf(now);
  if (book.own || today <= LAST_DAY || (book.sales ?? []).some((s) => s.id.startsWith(`today-${today}-`))) return book;
  const has = new Set((book.sales ?? []).filter((s) => s.sample).map((s) => dayOf(s.at)));
  const missing = Array.from({ length: MOST }, (_, k) => dayOf(new Date(now.getTime() - (MOST - k) * DAY))).filter((d) => d > LAST_DAY && !has.has(d));
  const fresh = todaySales(now);
  const sales = [...(book.sales ?? []), ...missing.flatMap(salesOn), ...fresh].sort((a, b) => b.at.localeCompare(a.at));

  const lent = fresh.find((s) => s.pay === "khata")!;
  const before = accounts(book).find((a) => a.customer === REGULAR)?.amount ?? 0;
  const credits: Credit[] = [...(book.credits ?? []), { id: `${lent.id}-k`, at: lent.at, customer: REGULAR, amount: saleTotal(lent), saleId: lent.id, sample: true },
    { id: `today-${today}-paid`, at: fresh[fresh.length - 2].at, customer: REGULAR, amount: -(before > 0 ? before : 100), saleId: null, sample: true }];

  const next = { ...book, sales, credits, ...around(book, sales, now) };
  const at = new Date(midnight(today)).toISOString();
  const was = new Map(stock(book, PRODUCTS).map((s) => [s.productId, s.pieces]));
  const shelf = (book.shelf ?? []).map((s) => {
    if (!was.has(s.productId) || s.at > at) return s;
    const sold = sales.filter((x) => x.at > at).flatMap((x) => x.lines).filter((l) => l.productId === s.productId).reduce((n, l) => n + l.pieces, 0);
    const came = next.deliveries.filter((d) => d.at > at).flatMap((d) => d.items).filter((i) => i.productId === s.productId).reduce((n, i) => n + i.pieces, 0);
    return { ...s, pieces: Math.max(0, was.get(s.productId)! + sold - came), at };
  });
  return { ...next, shelf };
}

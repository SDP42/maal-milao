import { hindiName, type Shop } from "@/lib/agent/tools";
import { J, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { dues, type Pay } from "./book";
import { records, type Record_ } from "./brief";
import { costAt } from "./profit";
import { accounts, dayOf, saleTotal } from "./till";

/** Everything on the dashboard is added up from written records. Nothing is estimated here. */
export type Span = 7 | 30 | 90;
const DAY = 86_400_000;
const paise = (n: number) => Math.round(n * 100);
const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

export interface Bar { from: string; to: string; cash: number; upi: number; khata: number; total: number }
export interface ItemRow { productId: string; item: string; pieces: number; sales: number; /** Null when no bill shows what it cost. */ profit: number | null }
export interface Insight {
  span: Span; from: string; to: string;
  sales: number; bills: number;
  /** Change against the days just before, in percent. Null when those days are not fully on record. */
  change: number | null;
  profit: number; covered: number; unknown: string[];
  caught: number; caughtIn: number; checked: number;
  lend: number; owe: number;
  bars: Bar[]; items: ItemRow[]; hours: { hour: number; sales: number }[];
  suppliers: Record_[]; ages: { name: string; amount: number; people: number }[];
  /** First day with a sale. Days before it are unknown, not zero. */
  since: string | null; sample: boolean;
}

export function insight(shop: Shop, span: Span): Insight {
  const { book, now } = shop;
  const today = dayOf(now);
  const back = (n: number) => dayOf(new Date(now.getTime() - n * DAY));
  const from = back(span - 1);
  const all = (book.sales ?? []).map((s) => ({ s, day: dayOf(s.at), total: paise(saleTotal(s)) }));
  const inside = all.filter((x) => x.day >= from && x.day <= today);
  const since = all.reduce<string | null>((a, x) => (!a || x.day < a ? x.day : a), null);

  // Today is still going on, so whole days are compared with whole days.
  const sum = (a: string, b: string) => all.filter((x) => x.day >= a && x.day <= b).reduce((n, x) => n + x.total, 0);
  const [recent, before] = [sum(back(span), back(1)), sum(back(span * 2), back(span + 1))];
  const change = since && since <= back(span * 2) && before ? Math.round(((recent - before) / before) * 100) : null;

  const step = span === 90 ? 7 : 1;
  const bars: Bar[] = [];
  for (let k = span; k > 0; k -= step) bars.push({ from: back(k - 1), to: back(Math.max(0, k - step)), cash: 0, upi: 0, khata: 0, total: 0 });
  const rows = new Map<string, ItemRow & { missing: boolean }>();
  const hours = new Map<number, number>();
  for (const { s, day, total } of inside) {
    const bar = bars.find((b) => day >= b.from && day <= b.to);
    if (bar) { bar[s.pay as Pay] += total; bar.total += total; }
    const hour = new Date(Date.parse(s.at) + 5.5 * 3_600_000).getUTCHours();
    hours.set(hour, (hours.get(hour) ?? 0) + total);
    for (const l of s.lines) {
      const r = rows.get(l.productId) ?? { productId: l.productId, item: l.item, pieces: 0, sales: 0, profit: 0, missing: false };
      const cost = costAt(book, l.productId, s.at);
      r.pieces += l.pieces; r.sales += paise(l.price) * l.pieces;
      if (cost === null) r.missing = true; else r.profit = (r.profit ?? 0) + (paise(l.price) - paise(cost)) * l.pieces;
      rows.set(l.productId, r);
    }
  }
  const items = [...rows.values()].map(({ missing, ...r }) => ({ ...r, sales: r.sales / 100, profit: missing ? null : r.profit! / 100 })).sort((a, b) => b.sales - a.sales);
  const came = book.deliveries.filter((d) => !d.opening && dayOf(d.at) >= from && dayOf(d.at) <= today);
  const wrong = came.map((d) => d.issues.reduce((n, i) => n + (i.kind === "short" || i.kind === "rate_up" ? paise(i.rupees ?? 0) : 0), 0));
  const credit = accounts(book).filter((a) => a.amount > 0);
  const old = (a: { since: string }) => Math.floor((Date.parse(today) - Date.parse(dayOf(a.since))) / DAY);
  const ages = ([["7 din tak", 0, 7], ["8 se 30 din", 8, 30], ["30 din se purana", 31, Infinity]] as const).map(([name, a, b]) => { const list = credit.filter((c) => old(c) >= a && old(c) <= b); return { name, people: list.length, amount: list.reduce((n, c) => n + paise(c.amount), 0) / 100 }; });
  const sold = items.filter((i) => i.profit !== null);
  return {
    span, from, to: today, sales: inside.reduce((n, x) => n + x.total, 0) / 100, bills: inside.length, change,
    profit: sold.reduce((n, i) => n + paise(i.profit!), 0) / 100, covered: sold.reduce((n, i) => n + paise(i.sales), 0) / 100, unknown: items.filter((i) => i.profit === null).map((i) => i.item),
    caught: wrong.reduce((a, b) => a + b, 0) / 100, caughtIn: wrong.filter(Boolean).length, checked: came.length,
    lend: credit.reduce((n, c) => n + paise(c.amount), 0) / 100, owe: dues(book).reduce((n, d) => n + paise(d.amount), 0) / 100,
    bars: bars.map((b) => ({ ...b, cash: b.cash / 100, upi: b.upi / 100, khata: b.khata / 100, total: b.total / 100 })), items,
    hours: Array.from({ length: 24 }, (_, hour) => ({ hour, sales: (hours.get(hour) ?? 0) / 100 })),
    suppliers: records({ ...book, deliveries: came }), ages, since, sample: !book.own,
  };
}

const SPAN: Record<Span, [string, string]> = { 7: ["सात दिन", "7 din"], 30: ["तीस दिन", "30 din"], 90: ["नब्बे दिन", "90 din"] };
/** The dashboard in a few spoken sentences, for an owner who would rather listen than read. */
export function insightLine(i: Insight, shop: Shop): Line {
  if (!i.bills) return { hi: "इन दिनों की कोई बिक्री नहीं लिखी है।", show: "In dinon ki koi bikri nahi likhi hai." };
  const hi: string[] = [T`${SPAN[i.span][0]} में ${Math.round(i.sales)} रुपये की बिक्री लिखी है।`];
  const show = [`${SPAN[i.span][1]} mein ${rs(i.sales)} ki bikri likhi hai.`];
  if (i.change) { hi.push(i.change > 0 ? T`पहले से ${i.change} प्रतिशत ज़्यादा।` : T`पहले से ${-i.change} प्रतिशत कम।`); show.push(`Pehle se ${Math.abs(i.change)}% ${i.change > 0 ? "zyada" : "kam"}.`); }
  if (i.covered) { hi.push(T`माल पर मुनाफ़ा ${Math.round(i.profit)} रुपये।`); show.push(`Maal par munafa ${rs(i.profit)}.`); }
  const top = [...i.items].filter((x) => x.profit !== null).sort((a, b) => b.profit! - a.profit!)[0];
  const p = top && shop.products.find((x) => x.id === top.productId);
  if (p && top.profit! > 0) { hi.push(T`सबसे ज़्यादा कमाई ${hindiName(p)} से।`); show.push(`Sabse zyada kamai ${p.name} se.`); }
  if (i.caught) { hi.push(T`बिल मिलाने से ${Math.round(i.caught)} रुपये का फ़र्क पकड़ा गया।`); show.push(`Bill milane se ${rs(i.caught)} ka farak pakda gaya.`); }
  return { hi: J(hi, " "), show: show.join(" ") };
}

/** Opens in Excel or Google Sheets. A cell that starts like a formula is made plain text. */
export function salesCsv(shop: Shop, i: Insight): string {
  const cell = (v: string | number) => { const s = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v); return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
  const rows = (shop.book.sales ?? []).filter((s) => dayOf(s.at) >= i.from && dayOf(s.at) <= i.to).flatMap((s) => s.lines.map((l) => [dayOf(s.at), l.item, l.pieces, l.price, (paise(l.price) * l.pieces) / 100, costAt(shop.book, l.productId, s.at) ?? "", s.pay, s.customer ?? "", s.sample ? "sample" : ""]));
  return "\uFEFF" + [["date", "item", "pieces", "price", "amount", "cost_each", "payment", "customer", "note"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

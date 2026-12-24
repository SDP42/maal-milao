import type { Product } from "@/lib/engine/types";
import type { Shop } from "@/lib/agent/tools";
import { orderSize } from "@/lib/ml/forecast";
import { dues, owed, type Book } from "./book";
import { addDays, between, buying, categoryOf, isLong, learn, upcoming, type Plan, type ShopEvent } from "./events";
import { margins } from "./profit";
import { accounts, dayOf, saleTotal, stock } from "./till";

/** Looking ahead: what is likely to happen, and what to do about it. The arithmetic is all here; no model writes a figure. */
const paise = (n: number) => Math.round(n * 100);
export const planOf = (book: Book): Plan => book.plan ?? {};

export interface Ahead { productId: string; item: string; have: number; /** Pieces a day, with festivals counted. */ daily: number[]; /** The same days without them. */ plain: number[]; cost: number | null; price: number | null; box: number; why: string | null; learned: string[] }
/** Daily demand for every product. On days when two events overlap the larger one counts, not both. */
export function ahead(shop: Shop, days: number): Ahead[] {
  const plan = planOf(shop.book);
  const today = dayOf(shop.now);
  const events = upcoming(shop.now, days + 21, plan).filter((e) => !isLong(e));
  const cost = new Map(margins(shop.book, shop.products).map((m) => [m.productId, m.cost]));
  const have = new Map(stock(shop.book, shop.products).map((s) => [s.productId, s.pieces]));
  return shop.products.flatMap((p) => {
    const f = shop.model?.forecast(p.id, days);
    if (!f || !have.has(p.id)) return [];
    const category = categoryOf(p);
    const mine = category ? events.filter((e) => e.up.includes(category)) : [];
    const l = mine.length ? learn(shop.book, p, plan, shop.now) : { factor: 1, events: [] };
    let why: string | null = null;
    const daily = f.daily.map((n, i) => {
      const day = addDays(today, i);
      const on = mine.filter((e) => { const w = buying(e); return day >= w.from && day <= w.to; });
      if (!on.length) return n;
      why ??= on[0].name;
      const strong = on.some((e) => e.strength === "strong up");
      return n * Math.max(1, 1 + (l.factor - 1) * (strong ? 2 : 1));
    });
    return [{ productId: p.id, item: p.name, have: have.get(p.id)!, daily, plain: f.daily, cost: cost.get(p.id) ?? null, price: p.price ?? null, box: p.packSize ?? 1, why, learned: l.events }];
  });
}
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);

export interface EventPlan { event: ShopEvent; days: number; /** Last day to place the order, two days before buying starts. */ orderBy: string; late: boolean; items: { productId: string; item: string; have: number; need: number; extra: number; order: number; cost: number | null }[]; /** Goods people buy for it that this shop does not keep. */ missing: string[]; long: boolean }
export function eventPlans(shop: Shop, days = 45): EventPlan[] {
  const today = dayOf(shop.now);
  const all = ahead(shop, days);
  const kept = new Set(shop.products.map(categoryOf));
  return upcoming(shop.now, days, planOf(shop.book)).map((event) => {
    const w = buying(event);
    const from = Math.max(0, between(today, w.from));
    const to = Math.min(days - 1, between(today, w.to));
    const long = isLong(event);
    const items = long ? [] : all.filter((a) => event.up.includes(categoryOf(shop.products.find((p) => p.id === a.productId)!) ?? "")).map((a) => {
      const need = Math.ceil(sum(a.daily.slice(0, to + 1)));
      const order = orderSize(a.have, need, a.box);
      return { productId: a.productId, item: a.item, have: a.have, need, extra: Math.round(sum(a.daily.slice(from, to + 1)) - sum(a.plain.slice(from, to + 1))), order, cost: a.cost === null ? null : (paise(a.cost) * order) / 100 };
    });
    const orderBy = addDays(w.from, -2);
    return { event, days: between(today, event.start), orderBy, late: orderBy < today, items, missing: event.up.filter((c) => !kept.has(c)), long };
  });
}

export interface Buy { productId: string; item: string; pieces: number; boxes: number; cost: number; /** Profit expected in the period from these pieces. */ earns: number }
export interface Basket { budget: number; spent: number; earns: number; buys: Buy[]; /** Wanted, but the money ran out. */ left: string[]; unknown: string[] }
/**
 * The best use of a fixed amount of money. Each product can be bought in whole boxes only, and a box is worth
 * only what is likely to sell before the next order. Every mix is compared, so the answer is the best one.
 */
export function basket(shop: Shop, budget: number, days = 10): Basket {
  const all = ahead(shop, days);
  const steps = 2000;
  const unit = Math.max(0.01, budget / steps);
  const options = all.flatMap((a) => {
    if (a.cost === null || a.price === null || a.price <= a.cost) return [];
    const short = Math.max(0, sum(a.daily) - a.have);
    const max = Math.min(40, Math.ceil(short / a.box));
    const picks = Array.from({ length: max }, (_, k) => { const boxes = k + 1; const pieces = boxes * a.box; const cost = (paise(a.cost!) * pieces) / 100; return { boxes, pieces, cost, size: Math.ceil(cost / unit - 1e-9), earns: Math.min(short, pieces) * (a.price! - a.cost!) }; }).filter((x) => x.cost <= budget && x.size <= steps);
    return short >= 1 ? [{ a, picks }] : [];
  });
  let best = new Float64Array(steps + 1);
  const chose: Int16Array[] = [];
  for (const { picks } of options) {
    const next = best.slice();
    const pick = new Int16Array(steps + 1).fill(-1);
    picks.forEach((p, k) => { for (let c = p.size; c <= steps; c++) { const v = best[c - p.size] + p.earns; if (v > next[c] + 1e-9) { next[c] = v; pick[c] = k; } } });
    best = next; chose.push(pick);
  }
  const buys: Buy[] = [];
  let c = steps;
  for (let i = options.length - 1; i >= 0; i--) { const k = chose[i][c]; if (k < 0) continue; const p = options[i].picks[k]; buys.push({ productId: options[i].a.productId, item: options[i].a.item, pieces: p.pieces, boxes: p.boxes, cost: p.cost, earns: Math.round(p.earns) }); c -= p.size; }
  return { budget, buys: buys.sort((x, y) => y.earns - x.earns), spent: buys.reduce((n, b) => n + paise(b.cost), 0) / 100, earns: buys.reduce((n, b) => n + b.earns, 0),
    left: options.filter((o) => !buys.some((b) => b.productId === o.a.productId)).map((o) => o.a.item), unknown: all.filter((a) => a.cost === null && sum(a.daily) > a.have).map((a) => a.item) };
}

export interface CashDay { day: string; in: number; out: number; left: number; pays: string[] }
export interface CashAhead { days: CashDay[]; lowest: CashDay; /** First day the money runs out. */ short: CashDay | null; /** Share of sales paid at once, from the last four weeks. */ share: number }
/** Money in hand, day by day: likely paid sales in, supplier bills, fresh stock and daily spending out. */
export function cashAhead(shop: Shop, days = 14): CashAhead | null {
  const all = ahead(shop, days);
  const plan = planOf(shop.book);
  if (!all.length || plan.cash === undefined) return null;
  const today = dayOf(shop.now);
  const recent = (shop.book.sales ?? []).filter((s) => dayOf(s.at) >= addDays(today, -28));
  const total = recent.reduce((n, s) => n + saleTotal(s), 0);
  const share = total ? recent.filter((s) => s.pay !== "khata").reduce((n, s) => n + saleTotal(s), 0) / total : 1;
  const bills = shop.book.deliveries.map((d) => ({ name: d.supplier, amount: owed(shop.book, d), due: d.due })).filter((d) => d.amount && d.due);
  let left = plan.cash;
  // When the shelf is empty, each day's need is bought again at the last rate. Without a known rate it stops selling.
  const shelf = all.map((a) => a.have);
  const list = Array.from({ length: days }, (_, i): CashDay => {
    const day = addDays(today, i);
    let again = 0;
    const sold = all.reduce((n, a, k) => { const own = Math.min(shelf[k], a.daily[i]); shelf[k] -= own; const more = a.cost === null ? 0 : a.daily[i] - own; again += more * (a.cost ?? 0); return n + (own + more) * (a.price ?? 0); }, 0);
    const pays = bills.filter((b) => (i ? b.due === day : b.due! <= day));
    const [inn, out] = [Math.round(sold * share), Math.round(again) + pays.reduce((n, b) => n + b.amount, 0) + (plan.spend ?? 0)];
    left += inn - out;
    return { day, in: inn, out, left: Math.round(left), pays: pays.map((b) => b.name) };
  });
  return { days: list, share, lowest: list.reduce((a, b) => (b.left < a.left ? b : a)), short: list.find((d) => d.left < 0) ?? null };
}

export interface Pay { supplier: string; amount: number; due: string | null; days: number | null; /** Enough money in hand after the bills above it. */ can: boolean | null }
/** Oldest due date first. A bill is never split. */
export function payFirst(shop: Shop): Pay[] {
  let left = planOf(shop.book).cash ?? null;
  return dues(shop.book).map((d) => { const can = left === null ? null : left >= d.amount; if (can) left! -= d.amount; return { supplier: d.supplier, amount: d.amount, due: d.next, days: d.next ? between(dayOf(shop.now), d.next) : null, can }; });
}

export interface Dead { productId: string; item: string; have: number; /** Pieces beyond a month of sales. */ spare: number; stuck: number | null; lasts: number | null }
/** Goods that hold money: more than 45 days of stock. */
export function slow(shop: Shop): Dead[] {
  return ahead(shop, 30).flatMap((a) => {
    const month = sum(a.plain);
    const lasts = month > 0 ? Math.round((a.have / month) * 30) : null;
    if (a.have < 1 || (lasts !== null && lasts <= 45)) return [];
    const spare = Math.floor(a.have - month);
    return [{ productId: a.productId, item: a.item, have: a.have, spare, stuck: a.cost === null ? null : (paise(a.cost) * spare) / 100, lasts }];
  }).sort((x, y) => (y.stuck ?? 0) - (x.stuck ?? 0));
}

export interface Scheme { paid: number; total: number; each: number; saves: number; percent: number; /** Days to sell all of it. */ days: number | null; verdict: "take" | "less" | "unknown"; /** Paid pieces that sell within a month, in whole sets. */ better: number }
/** "Buy 10, get 1": what it is really worth, and whether this shop can sell it in a month. */
export function scheme(shop: Shop, productId: string, buy: number, free: number, rate: number, sets = 1): Scheme | null {
  if (!(buy > 0) || !(free >= 0) || !(rate > 0) || !(sets > 0)) return null;
  const a = ahead(shop, 30).find((x) => x.productId === productId);
  const [paid, total] = [buy * sets, (buy + free) * sets];
  const daily = a ? sum(a.plain) / 30 : 0;
  const days = daily > 0 ? Math.ceil((a!.have + total) / daily) : null;
  const room = daily > 0 ? Math.max(0, Math.floor((daily * 30 - a!.have) / (buy + free))) : 0;
  return { paid, total, each: Math.round((paise(rate) * buy) / (buy + free)) / 100, saves: (paise(rate) * free * sets) / 100, percent: Math.round((free / (buy + free)) * 100), days, verdict: days === null ? "unknown" : days <= 30 ? "take" : "less", better: room * buy };
}

export interface Raise { margin: number; after: number; /** Share of sales that can be lost before the new price earns less. */ canLose: number }
/** No guess about how customers react: only how many of them the shop could lose and still earn the same. */
export function raise(price: number, cost: number, next: number): Raise | null {
  const [m, n] = [paise(price) - paise(cost), paise(next) - paise(cost)];
  return n > 0 && m > 0 && next > price ? { margin: m / 100, after: n / 100, canLose: Math.floor((1 - m / n) * 100) } : null;
}

export interface Credit { customer: string; amount: number; days: number; /** Share of everything taken that came back. */ paid: number; flag: "ok" | "watch" | "stop" }
/** From this shop's own khata only. It never compares people with anyone outside. */
export function creditCheck(shop: Shop): Credit[] {
  return accounts(shop.book).filter((a) => a.amount > 0).map((a) => {
    const took = a.entries.filter((e) => e.amount > 0).reduce((n, e) => n + e.amount, 0);
    const days = between(dayOf(a.since), dayOf(shop.now));
    const paid = took ? Math.round(((took - a.amount) / took) * 100) : 0;
    return { customer: a.customer, amount: a.amount, days, paid, flag: days > 30 ? "stop" as const : days > 7 && paid < 50 ? "watch" as const : "ok" as const };
  }).sort((x, y) => y.days - x.days);
}
export type { Product };

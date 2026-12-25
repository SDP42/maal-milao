import type { Product } from "@/lib/engine/types";
import type { Forecaster } from "@/lib/ml/forecast";
import { change, type Book } from "./book";
import { daysTo } from "./brief";
import { stock } from "./till";

export interface Expiring { id: string; productId: string; item: string; date: string; days: number; pieces: number | null; /** Pieces the forecast says will still be on the shelf that day. */ left: number | null; rupees: number | null; sample?: boolean }

const real = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
/** Packets often print only a month. The last day of that month is used. */
export function toDate(text: string | null): string | null {
  if (!text) return null;
  const month = /^(\d{4})-(\d{2})$/.exec(text);
  if (month && +month[2] >= 1 && +month[2] <= 12) return new Date(Date.UTC(+month[1], +month[2], 0)).toISOString().slice(0, 10);
  return real(text) ? text : null;
}

/** Pieces that sell from today up to a day this many days away, by the shop's own sales. Null when they are not known. */
export function sellsBy(model: Forecaster | null, productId: string, days: number): number | null {
  const daily = model?.forecast(productId, 14);
  if (!daily) return null;
  return days <= 14 ? daily.daily.slice(0, Math.max(0, days)).reduce((n, x) => n + x, 0) : (daily.total / 14) * days;
}

/** Every dated lot, soonest first. The oldest lot is taken to sell first. */
export function expiring(book: Book, products: Product[], model: Forecaster | null, now: Date): Expiring[] {
  const have = new Map(stock(book, products).map((s) => [s.productId, s.pieces]));
  const ahead = new Map<string, number>();
  return [...(book.expiry ?? [])].sort((a, b) => a.date.localeCompare(b.date)).flatMap((e) => {
    const p = products.find((x) => x.id === e.productId);
    if (!p) return [];
    const total = have.get(e.productId);
    const earlier = ahead.get(e.productId) ?? 0;
    const pieces = total === undefined ? e.pieces : Math.max(0, Math.min(e.pieces ?? total, total - earlier));
    if (pieces === 0) return [];
    ahead.set(e.productId, earlier + (pieces ?? 0));
    const days = daysTo(e.date, now);
    const sells = sellsBy(model, e.productId, days);
    const left = pieces === null || sells === null ? null : Math.max(0, Math.round(earlier + pieces - Math.max(sells, earlier)));
    return [{ id: e.id, productId: p.id, item: p.name, date: e.date, days, pieces, left, rupees: left !== null && p.price ? (left * Math.round(p.price * 100)) / 100 : null, sample: e.sample }];
  });
}
/** Needs attention: expired, or not going to sell in time within a month. */
export const atRisk = (list: Expiring[]) => list.filter((e) => e.days < 0 || (e.days <= 30 && (e.left === null || e.left > 0)));

export function addExpiry(productId: string, date: string, pieces: number | null): string | null {
  const id = crypto.randomUUID();
  return change((b) => ({ ...b, expiry: [...(b.expiry ?? []).filter((e) => !(e.productId === productId && e.date === date)), { id, productId, date, pieces }] })) ? id : null;
}
export const removeExpiry = (id: string) => change((b) => ({ ...b, expiry: (b.expiry ?? []).filter((e) => e.id !== id) }));

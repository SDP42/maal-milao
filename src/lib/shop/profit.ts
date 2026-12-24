import type { Product } from "@/lib/engine/types";
import { change, type Book, type Sale } from "./book";
import { dayOf } from "./till";

const paise = (n: number) => Math.round(n * 100);

/** Prices the owner has changed win over the starting ones. */
export const withPrices = (book: Book, products: Product[]): Product[] => products.map((p) => (book.prices?.[p.id] ? { ...p, price: book.prices[p.id] } : p));
export const setPrice = (productId: string, price: number) => change((b) => ({ ...b, prices: { ...b.prices, [productId]: price } }));

/** What the shop last paid for one piece, on or before a moment. Null when no bill shows it. */
export function costAt(book: Book, productId: string, at: string): number | null {
  const rows = book.deliveries.filter((d) => d.at <= at).sort((a, b) => b.at.localeCompare(a.at));
  for (const d of rows) { const i = d.items.find((x) => x.productId === productId && x.rate !== null); if (i) return i.rate; }
  return null;
}

export interface Profit { profit: number; covered: number; unknown: string[] }
/** Selling price minus last buying rate. Rent, electricity and wages are not in it. Items without a bill are named, not guessed. */
export function profit(book: Book, days: string[], productId?: string): Profit {
  let sum = 0;
  let covered = 0;
  const unknown = new Set<string>();
  for (const s of (book.sales ?? []).filter((x: Sale) => days.includes(dayOf(x.at)))) for (const l of s.lines) {
    if (productId && l.productId !== productId) continue;
    const cost = costAt(book, l.productId, s.at);
    if (cost === null) { unknown.add(l.item); continue; }
    sum += (paise(l.price) - paise(cost)) * l.pieces;
    covered += paise(l.price) * l.pieces;
  }
  return { profit: sum / 100, covered: covered / 100, unknown: [...unknown] };
}

export interface Margin { productId: string; item: string; price: number; cost: number; before: number | null; margin: number; percent: number; lost: number; keep: number | null }
/** What is earned on one piece, and what the last rate rise took away. Worst change first. */
export function margins(book: Book, products: Product[], extra: { productId: string; rate: number }[] = []): Margin[] {
  return products.flatMap((p) => {
    if (!p.price) return [];
    const rates = [...book.deliveries].sort((a, b) => a.at.localeCompare(b.at)).flatMap((d) => d.items).filter((i) => i.productId === p.id && i.rate !== null).map((i) => i.rate!);
    rates.push(...extra.filter((e) => e.productId === p.id).map((e) => e.rate));
    const cost = rates.at(-1);
    if (cost === undefined) return [];
    const before = rates.findLast((r) => r !== cost) ?? null;
    const margin = (paise(p.price) - paise(cost)) / 100;
    const rose = before !== null && cost > before;
    return [{ productId: p.id, item: p.name, price: p.price, cost, before, margin, percent: Math.round((margin / p.price) * 100), lost: rose ? (paise(cost) - paise(before)) / 100 : 0,
      // The price that would earn the same rupees as before. Packed goods can never go above the printed MRP.
      keep: rose ? Math.ceil(p.price + cost - before) : null }];
  }).sort((a, b) => b.lost - a.lost || a.percent - b.percent);
}

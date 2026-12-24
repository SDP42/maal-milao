import type { Book } from "@/lib/shop/book";
import { dayOf } from "@/lib/shop/till";
import { HORIZON, train, type Forecaster } from "./forecast";

const DAY = 86_400_000;
export const LEAST = 7;
/** The four models need this much history to be trained and then checked on weeks they have not seen. */
const ENOUGH = 112;

/** A forecast from the shop's own sales. Nothing for the first week, then an average, then trained models. */
export function ownModel(book: Book, now: Date): Forecaster | null {
  const sales = book.sales ?? [];
  if (!sales.length || !book.own) return null;
  const first = Date.parse(sales.reduce((a, s) => (s.at < a ? s.at : a), sales[0].at).slice(0, 10));
  const start = Date.parse(dayOf(new Date(first + 6 * 3_600_000)));
  // Today is not over, so it is left out.
  const days = Math.round((Date.parse(dayOf(now)) - start) / DAY);
  if (days < LEAST) return null;
  const series = Object.fromEntries(book.own.products.map((p) => [p.id, Array<number>(days).fill(0)]));
  for (const s of sales) {
    const i = Math.round((Date.parse(dayOf(s.at)) - start) / DAY);
    if (i < 0 || i >= days) continue;
    for (const l of s.lines) if (series[l.productId]) series[l.productId][i] += l.pieces;
  }
  if (days >= ENOUGH) return train(series, (i) => new Date(start + i * DAY));
  const last = Math.min(days, 28);
  return { averageOf: last, forecast: (id, ahead = HORIZON) => {
    const mine = series[id]?.slice(-last);
    // An item that was never sold has no estimate, which is not the same as zero.
    if (!mine?.some(Boolean)) return null;
    const mean = mine.reduce((a, b) => a + b, 0) / last;
    const total = mean * ahead;
    return { daily: Array<number>(ahead).fill(mean), total, upper: total + 1.28 * Math.sqrt(Math.max(1, total)) };
  } };
}

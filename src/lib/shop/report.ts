import { J, N, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import type { Shop } from "@/lib/agent/tools";
import { dues } from "./book";
import { daysTo } from "./brief";
import { profit } from "./profit";
import { dayOf, today } from "./till";

export interface Report { day: string; total: number; sales: number; cash: number; upi: number; credit: number; repaid: number; profit: number; unknown: string[]; paid: number; gap: number | null; best: { item: string; pieces: number } | null; next: { supplier: string; amount: number; days: number } | null }

/** One day, added up from what was written. Nothing here is estimated. */
export function dayReport(shop: Shop): Report {
  const { book, now } = shop;
  const day = dayOf(now);
  const t = today(book, day);
  const p = profit(book, [day]);
  const pieces = new Map<string, number>();
  for (const s of book.sales ?? []) if (dayOf(s.at) === day) for (const l of s.lines) pieces.set(l.item, (pieces.get(l.item) ?? 0) + l.pieces);
  const best = [...pieces].sort((a, b) => b[1] - a[1])[0];
  const cash = book.cash?.find((c) => dayOf(c.at) === day);
  const due = dues(book).find((d) => d.next);
  return { day, total: t.total, sales: t.sales, cash: t.cash, upi: t.upi, credit: t.khata, repaid: t.repaid, profit: p.profit, unknown: p.unknown,
    paid: book.payments.filter((x) => dayOf(x.at) === day).reduce((n, x) => n + Math.round(x.amount * 100), 0) / 100,
    gap: cash ? Math.round((cash.counted - cash.expected) * 100) / 100 : null,
    best: best ? { item: best[0], pieces: best[1] } : null,
    next: due?.next ? { supplier: due.supplier, amount: due.amount, days: daysTo(due.next, now) } : null };
}

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export function reportLine(r: Report, hindi: (item: string) => string): Line {
  if (!r.sales) return { hi: "आज कोई बिक्री नहीं लिखी गई। लिखेंगे तो हिसाब बता दूंगी।", show: "Aaj koi bikri nahi likhi gayi. Likhenge toh hisaab bata dungi." };
  const hi = [T`आज ${r.total} रुपये की बिक्री लिखी है।`, T`माल पर मुनाफ़ा ${r.profit} रुपये।`];
  const show = [`Aaj ${rs(r.total)} ki bikri likhi hai.`, `Maal par munafa ${rs(r.profit)}.`];
  if (r.credit) { hi.push(T`उसमें ${r.credit} रुपये उधार गए।`); show.push(`Usmein ${rs(r.credit)} udhaar gaye.`); }
  if (r.best) { hi.push(T`सबसे ज़्यादा ${N(hindi(r.best.item), r.best.item)} बिका, ${r.best.pieces}।`); show.push(`Sabse zyada ${r.best.item} bika, ${r.best.pieces}.`); }
  if (r.gap) { hi.push(T`गल्ले में ${Math.abs(r.gap)} रुपये का फ़र्क है।`); show.push(`Galle mein ${rs(Math.abs(r.gap))} ka farak hai.`); }
  return { hi: J(hi, " "), show: show.join(" ") };
}
export const reportText = (r: Report) => [`Aaj ka hisaab, ${r.day}`, `Bikri: ${rs(r.total)} (${r.sales})`, `Cash ${rs(r.cash)}, UPI ${rs(r.upi)}, udhaar ${rs(r.credit)}`, `Maal par munafa: ${rs(r.profit)}${r.unknown.length ? ` (${r.unknown.join(", ")} chhodkar)` : ""}`, `Udhaar wapas aaya: ${rs(r.repaid)}`, `Supplier ko diya: ${rs(r.paid)}`, ...(r.gap === null ? [] : [`Galle ka farak: ${rs(r.gap)}`]), ...(r.next ? [`Agla dena: ${r.next.supplier} ${rs(r.next.amount)}`] : [])].join("\n");

import { dateAt, DAYS, LAST_DAY, sampleSales } from "@/lib/ml/sampleSales";
import type { Delivery, Payment, Sale } from "./book";
import { PRODUCTS } from "./sample";

/** Six weeks of made-up past for the sample shop, so the dashboard has something to add up. All of it is marked sample. */
const BACK = 45;
/** Hours (UTC) and how much of a day's trade falls in each: a morning rush and a longer evening one. */
const HOURS: [string, number, Sale["pay"]][] = [["02:40", 0.16, "cash"], ["04:20", 0.2, "upi"], ["07:30", 0.12, "cash"], ["12:15", 0.24, "upi"], ["13:50", 0.28, "cash"]];

const daySales = (i: number, day: string, series = sampleSales()): Sale[] => {
  const left = new Map(PRODUCTS.map((p) => [p.id, series[p.id][i]]));
  return HOURS.flatMap(([hour, share, pay], h) => {
    const lines = PRODUCTS.flatMap((p) => {
      const all = series[p.id][i];
      const pieces = h === HOURS.length - 1 ? left.get(p.id)! : Math.min(left.get(p.id)!, Math.round(all * share));
      left.set(p.id, left.get(p.id)! - pieces);
      return pieces ? [{ productId: p.id, item: p.name, pieces, price: p.price! }] : [];
    });
    return lines.length ? [{ id: `past-${i}-${h}`, at: `${day}T${hour}:00.000Z`, lines, pay, customer: null, sample: true }] : [];
  });
};

export function pastSales(): Sale[] {
  const series = sampleSales();
  return Array.from({ length: BACK }, (_, k) => DAYS - BACK + k).flatMap((i) => daySales(i, dateAt(i).toISOString().slice(0, 10), series)).reverse();
}

/** A made-up day after the written past, copied from the same weekday four weeks round. Colgate ran out on the last day, so none is sold. */
export function salesOn(day: string): Sale[] {
  const after = Math.round((Date.parse(day) - Date.parse(LAST_DAY)) / 86_400_000);
  return daySales(DAYS - 28 + ((after - 1) % 28), day).map((s, h) => ({ ...s, id: `past-${day}-${h}`, lines: s.lines.filter((l) => l.productId !== "colgate") })).filter((s) => s.lines.length);
}

const bill = (id: string, supplier: string, date: string, items: [string, number, number][], issues: Delivery["issues"] = [], off = 0): Delivery => {
  const total = items.reduce((n, [, pieces, rate]) => n + pieces * rate, 0);
  return { id: `past-${id}`, at: `${date}T05:30:00.000Z`, supplier, billNumber: id, billDate: date, billTotal: total + off, agreed: total, due: null, photo: null, sample: true, issues,
    items: items.map(([productId, pieces, rate]) => ({ productId, item: PRODUCTS.find((p) => p.id === productId)!.name, pieces, rate })) };
};
export const PAST_BILLS: Delivery[] = [
  bill("GA-1151", "Gupta Agency", "2026-11-26", [["surf", 47, 118], ["maggi", 240, 12], ["parle", 216, 9]], [{ kind: "short", item: "Surf 1kg", rupees: 118, missing: 1 }], 118),
  bill("ST-388", "Shree Traders", "2026-11-22", [["tata-salt", 72, 24], ["colgate", 60, 51]]),
  bill("GA-1098", "Gupta Agency", "2026-11-06", [["surf", 60, 115], ["maggi", 288, 12], ["parle", 240, 9]]),
  bill("ST-371", "Shree Traders", "2026-11-05", [["tata-salt", 71, 23], ["colgate", 48, 51]], [{ kind: "short", item: "Tata Salt 1kg", rupees: 23, missing: 1 }], 23),
];
export const PAST_PAID: Payment[] = PAST_BILLS.map((d) => ({ id: `${d.id}-paid`, deliveryId: d.id, at: d.at, amount: d.agreed }));

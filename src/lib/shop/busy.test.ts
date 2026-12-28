import { describe, expect, it } from "vitest";
import { PRODUCTS } from "./sample";
import { DEMO_BOOK, dues, type Book } from "./book";
import { upToNow } from "./busy";
import { profit } from "./profit";
import { accounts, dayOf, saleTotal, stock, today } from "./till";

const NOW = new Date("2026-12-28T09:30:00.000Z");
const total = (b: Book, day: string) => (b.sales ?? []).filter((s) => dayOf(s.at) === day).reduce((n, s) => n + saleTotal(s), 0);

describe("the sample shop has already traded today", () => {
  const book = upToNow(DEMO_BOOK, NOW);
  it("shows cash, UPI and credit sales for today, with nothing in the future", () => {
    const d = today(book, "2026-12-28");
    expect(d.sales).toBeGreaterThan(10);
    expect(Math.min(d.cash, d.upi, d.khata, d.repaid)).toBeGreaterThan(0);
    expect(book.sales!.every((s) => s.at <= NOW.toISOString())).toBe(true);
  });
  it("leaves no empty day behind it", () => ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].forEach((d) => expect(total(book, d)).toBeGreaterThan(500)));
  it("keeps the shelf as it was", () => expect(stock(book, PRODUCTS).map((s) => [s.productId, s.pieces])).toEqual(stock(DEMO_BOOK, PRODUCTS).map((s) => [s.productId, s.pieces])));
  it("gives every sale its own id", () => expect(new Set(book.sales!.map((s) => s.id)).size).toBe(book.sales!.length));
  it("fills the other screens once: bills, closing, claim, licences and missed goods", () => {
    const next = upToNow(book, new Date("2026-12-30T04:00:00.000Z"));
    for (const b of [book, next]) expect([b.deliveries.filter((d) => d.supplier === "Mahavir Agency").length, b.cash!.length, b.claims!.length, b.papers!.length, b.missed!.length, b.runs!.length]).toEqual([3, 1, 1, 2, 3, 1]);
    expect(dues(book).map((d) => [d.supplier, d.amount])).toEqual([["Shree Traders", 1200], ["Mahavir Agency", 3908]]);
    expect(profit(book, ["2026-12-28"]).unknown).toEqual([]);
  });
  it("adds a day only once, and carries on the next day", () => {
    expect(upToNow(book, NOW)).toBe(book);
    const next = upToNow(book, new Date("2026-12-30T04:00:00.000Z"));
    expect(total(next, "2026-12-28")).toBe(total(book, "2026-12-28"));
    expect(total(next, "2026-12-29")).toBeGreaterThan(500);
    expect(stock(next, PRODUCTS).map((s) => s.pieces)).toEqual(stock(book, PRODUCTS).map((s) => s.pieces));
    expect(accounts(next).find((a) => a.customer === "Meena")!.amount).toBe(200);
  });
  it("works just after midnight too", () => {
    const night = new Date("2026-12-27T18:40:00.000Z");
    const b = upToNow(DEMO_BOOK, night);
    expect(today(b, "2026-12-28").sales).toBeGreaterThan(10);
    expect(b.sales!.every((s) => s.at <= night.toISOString())).toBe(true);
  });
  it("never touches an owner's own shop", () => { const own: Book = { ...DEMO_BOOK, own: { name: "Mine", products: [], since: "2026-12-26" } }; expect(upToNow(own, NOW)).toBe(own); });
});

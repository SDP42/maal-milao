import { describe, expect, it } from "vitest";
import { runTool, type Shop } from "@/lib/agent/tools";
import { Call } from "@/lib/agent/types";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { SAMPLE_BOOK, type Book, type Sale } from "./book";
import { atRisk, expiring, toDate } from "./expiry";
import { costAt, margins, profit, withPrices } from "./profit";
import { dayReport } from "./report";
import { PRODUCTS } from "./sample";

const now = new Date("2026-12-24T12:00:00Z");
const sale = (id: string, productId: string, pieces: number, price: number): Sale => ({ id, at: "2026-12-24T06:00:00Z", lines: [{ productId, item: PRODUCTS.find((p) => p.id === productId)!.name, pieces, price }], pay: "cash", customer: null });
const book: Book = { ...SAMPLE_BOOK, sales: [sale("a", "maggi", 10, 14), sale("b", "oil", 1, 158)] };
const shop: Shop = { book, feedback: [], products: PRODUCTS, model: train(sampleSales(), dateAt), now, waiting: 0 };

describe("profit", () => {
  it("uses the bill's rate and names what it cannot work out", () => expect(profit(book, ["2026-12-24"])).toEqual({ profit: 20, covered: 140, unknown: ["Fortune Oil 1L"] }));
  it("uses the rate from before the sale, not a later one", () => {
    const later = { ...book, deliveries: [{ ...book.deliveries[1], id: "x", at: "2026-12-25T00:00:00Z", items: [{ productId: "maggi", item: "Maggi 70g", pieces: 1, rate: 13 }] }, ...book.deliveries] };
    expect(costAt(later, "maggi", "2026-12-24T06:00:00Z")).toBe(12);
    expect(profit(later, ["2026-12-24"]).profit).toBe(20);
  });
  it("shows what a rate rise takes away", () => expect(margins(book, PRODUCTS, [{ productId: "surf", rate: 125 }])[0]).toMatchObject({ productId: "surf", before: 120, cost: 125, margin: 15, lost: 5, keep: 145 }));
  it("does not call a cheaper rate a loss", () => expect(margins(book, PRODUCTS, [{ productId: "surf", rate: 110 }]).find((m) => m.productId === "surf")).toMatchObject({ lost: 0, keep: null }));
  it("uses the owner's own price", () => expect(withPrices({ ...book, prices: { surf: 150 } }, PRODUCTS)[0].price).toBe(150));
});

describe("expiry", () => {
  it("reads a month as its last day, and refuses an impossible date", () => { expect(toDate("2027-02")).toBe("2027-02-28"); expect(toDate("2027-02-31")).toBeNull(); expect(toDate("2027-13")).toBeNull(); expect(toDate("kal")).toBeNull(); });
  it("warns only about goods that will not sell in time", () => {
    const list = expiring(book, PRODUCTS, shop.model, now);
    expect(list.map((e) => e.productId)).toEqual(["parle", "lifebuoy"]);
    expect(atRisk(list).map((e) => e.productId)).toEqual(["parle"]);
    expect(list[0].left).toBeGreaterThan(20);
    expect(list[0].left).toBeLessThan(60);
  });
  it("sells the older lot first", () => {
    const two = { ...book, expiry: [{ id: "1", productId: "surf", date: "2026-12-26", pieces: 6 }, { id: "2", productId: "surf", date: "2027-06-30", pieces: 15 }] };
    expect(expiring(two, PRODUCTS, shop.model, now).map((e) => [e.pieces, e.left])).toEqual([[6, 0], [15, 0]]);
  });
  it("drops a lot once the shelf is empty", () => expect(expiring({ ...book, expiry: [{ id: "1", productId: "colgate", date: "2026-12-26", pieces: 6 }] }, PRODUCTS, shop.model, now)).toEqual([]));
  it("asks for a date instead of making one up", async () => expect((await runTool(Call.parse({ tool: "note_expiry", item: "surf" }), shop)).action).toBeNull());
});

describe("the day", () => {
  it("adds up only what was written", () => expect(dayReport(shop)).toMatchObject({ total: 298, sales: 2, profit: 20, unknown: ["Fortune Oil 1L"], best: { item: "Maggi 70g", pieces: 10 }, gap: null, next: { supplier: "Shree Traders", amount: 1200, days: 2 } }));
  it("says so when nothing was written", async () => expect((await runTool(Call.parse({ tool: "day_report" }), { ...shop, book: SAMPLE_BOOK })).say.show).toContain("koi bikri nahi"));
  it("leaves out orders already closed", async () => {
    const orders = [{ id: "o1", at: "", body: { name: "Raju", lines: [{ item: "Surf", pieces: 1 }] } }];
    expect((await runTool(Call.parse({ tool: "customer_orders" }), { ...shop, orders })).say.show).toContain("Raju");
    expect((await runTool(Call.parse({ tool: "customer_orders" }), { ...shop, orders, book: { ...book, closed: ["o1"] } })).say.show).toContain("baaki nahi");
  });
});

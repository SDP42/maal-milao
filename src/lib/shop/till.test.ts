import { describe, expect, it } from "vitest";
import { SAMPLE_BOOK, type Book } from "./book";
import { PRODUCTS } from "./sample";
import { accounts, stock, today } from "./till";

const line = { productId: "maggi", item: "Maggi 70g", pieces: 2, price: 14 };
const book: Book = {
  ...SAMPLE_BOOK,
  sales: [
    { id: "a", at: "2026-12-24T05:00:00Z", lines: [line], pay: "cash", customer: null },
    { id: "b", at: "2026-12-24T06:00:00Z", lines: [{ ...line, pieces: 5 }], pay: "khata", customer: "Ramesh" },
    { id: "old", at: "2026-12-23T10:00:00Z", lines: [line], pay: "cash", customer: null },
  ],
  credits: [...SAMPLE_BOOK.credits!, { id: "b-k", at: "2026-12-24T06:00:00Z", customer: "ramesh", amount: 70, saleId: "b" }, { id: "r", at: "2026-12-24T07:00:00Z", customer: "Sunita", amount: -56, saleId: null }],
};

const shelf = SAMPLE_BOOK.shelf!.find((s) => s.productId === "maggi")!.pieces;
describe("till", () => {
  it("splits today by how it was paid", () => expect(today(book, "2026-12-24")).toMatchObject({ total: 98, cash: 28, khata: 70, sales: 2, repaid: 56, expectedCash: 84 }));
  it("takes only sales after the shelf count off the stock", () => expect(stock(book, PRODUCTS).find((s) => s.productId === "maggi")?.pieces).toBe(shelf - 7));
  it("adds a delivery that came after the shelf count", () => {
    const d = { ...SAMPLE_BOOK.deliveries[1], id: "new", at: "2026-12-24T06:00:00Z" };
    expect(stock({ ...SAMPLE_BOOK, deliveries: [d, ...SAMPLE_BOOK.deliveries] }, PRODUCTS).find((s) => s.productId === "maggi")?.pieces).toBe(shelf + 48);
  });
  it("keeps one account per customer", () => expect(accounts(book).map((a) => [a.customer, a.amount])).toEqual([["Ramesh", 310], ["Sunita", 100]]));
});

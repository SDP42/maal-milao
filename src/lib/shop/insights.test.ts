import { describe, expect, it } from "vitest";
import type { Shop } from "@/lib/agent/tools";
import { DEMO_BOOK, SAMPLE_BOOK, type Book } from "./book";
import { insight, insightLine, salesCsv } from "./insights";
import { PRODUCTS } from "./sample";
import { today } from "./till";

const now = new Date("2026-12-24T12:00:00Z");
const shop = (book: Book): Shop => ({ book, feedback: [], products: PRODUCTS, model: null, now, waiting: 0 });
const demo = shop(DEMO_BOOK);

describe("dashboard", () => {
  const i = insight(demo, 30);
  it("adds up to the same rupees every way it is cut", () => {
    const cents = (n: number) => Math.round(n * 100);
    const add = (l: number[]) => l.reduce((a, b) => a + cents(b), 0);
    expect(add(i.bars.map((b) => b.total))).toBe(cents(i.sales));
    expect(add(i.items.map((x) => x.sales))).toBe(cents(i.sales));
    expect(add(i.hours.map((x) => x.sales))).toBe(cents(i.sales));
    expect(add(i.bars.flatMap((b) => [b.cash, b.upi, b.khata]))).toBe(cents(i.sales));
    expect(add(i.bars.map((b) => today(DEMO_BOOK, b.from).total))).toBe(cents(i.sales));
  });
  it("has a bar for every day, and weeks for ninety days", () => { expect(i.bars).toHaveLength(30); expect(insight(demo, 90).bars).toHaveLength(13); expect(insight(demo, 90).bars.at(-1)!.to).toBe("2026-12-24"); });
  it("compares only when the earlier days are on record", () => { expect(insight(demo, 7).change).not.toBeNull(); expect(i.change).toBeNull(); });
  it("names items with no bill instead of guessing their profit", () => { expect(i.unknown.sort()).toEqual(["Fortune Oil 1L", "Lifebuoy soap"]); expect(i.items.find((x) => x.productId === "oil")!.profit).toBeNull(); });
  it("counts what checking the bill caught", () => expect([i.caught, i.caughtIn, i.checked]).toEqual([142, 2, 3]));
  it("says nothing was written when nothing was", () => { const e = shop(SAMPLE_BOOK); expect(insightLine(insight(e, 7), e).show).toContain("koi bikri nahi"); });
  it("speaks only figures that are on the screen", () => { const line = insightLine(i, demo).show; for (const n of line.match(/₹[\d,]+/g)!) expect([i.sales, i.profit, i.caught].map((x) => Math.round(x))).toContain(Number(n.replace(/[₹,]/g, ""))); });
  it("makes a sheet that cannot run a formula", () => {
    const evil = shop({ ...SAMPLE_BOOK, sales: [{ id: "x", at: "2026-12-24T06:00:00Z", pay: "khata", customer: "=HYPERLINK(1)", lines: [{ productId: "surf", item: "Surf, 1kg", pieces: 2, price: 140 }] }] });
    expect(salesCsv(evil, insight(evil, 7)).split("\r\n")[1]).toBe(`2026-12-24,"Surf, 1kg",2,140,280,120,khata,'=HYPERLINK(1),`);
  });
});

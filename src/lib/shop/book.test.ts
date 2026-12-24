import { describe, expect, it } from "vitest";
import { checkDelivery } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import { answer, planOffline } from "./ask";
import { SAMPLE_BOOK as book, alreadySaved, dues, incoming, makeDelivery, pastRates, type Book } from "./book";
import { PRODUCTS, SAMPLE_BILL } from "./sample";

const checked = () => makeDelivery(SAMPLE_BILL, checkDelivery(parseCount("Surf 18, Maggi 40, Parle-G 24"), SAMPLE_BILL, PRODUCTS, pastRates(book)), null, new Date("2026-12-24T06:00:00Z"));
const after = (): Book => ({ ...book, deliveries: [checked(), ...book.deliveries] });

describe("book", () => {
  it("saves what came, not what was billed", () => {
    const d = checked();
    expect(d.agreed).toBe(2946);
    expect(d.items[0]).toMatchObject({ productId: "surf", pieces: 18, rate: 125 });
    expect(d.due).toBe("2026-12-31");
  });
  it("leaves the due date empty when no credit is printed", () => {
    expect(makeDelivery({ ...SAMPLE_BILL, creditDays: null }, checkDelivery([], SAMPLE_BILL, PRODUCTS, []), null).due).toBeNull();
  });
  it("adds only unpaid bills to dues", () => {
    expect(dues(book).map((d) => [d.supplier, d.amount])).toEqual([["Shree Traders", 1200]]);
    expect(dues(after()).reduce((n, d) => n + d.amount, 0)).toBe(4146);
  });
  it("spots a bill saved before", () => {
    expect(alreadySaved(book, SAMPLE_BILL)).toBe(false);
    expect(alreadySaved(after(), { ...SAMPLE_BILL, supplier: "GUPTA AGENCY" })).toBe(true);
  });
  it("clears a finished item when more arrives", () => {
    expect(incoming(book).find((i) => i.productId === "colgate")?.finished).toBe(true);
    const more = { ...book.deliveries[0], id: "new", at: "2026-12-24T06:00:00Z" };
    expect(incoming({ ...book, deliveries: [more, ...book.deliveries] }).find((i) => i.productId === "colgate")?.finished).toBe(false);
  });
});

describe("questions", () => {
  const ask = (q: string, b = after()) => answer(planOffline(q), b, PRODUCTS);
  it("answers dues with its bill", () => expect(ask("Shree Traders ko kitna dena hai?")).toMatchObject({ show: expect.stringContaining("₹1,200"), sources: ["sample-st-412"] }));
  it("shows the old and new rate", () => {
    expect(ask("Surf ka rate kya tha?").show).toContain("₹125");
    expect(ask("Surf ka rate kya tha?").show).toContain("₹120");
  });
  it("lists what to order", () => expect(ask("Kya mangana hai?").show).toContain("Colgate"));
  it("counts problem deliveries", () => expect(ask("Gupta Agency mein kya gadbad thi?").show).toContain("2 delivery mein se 1"));
  it("never answers for a supplier who is not in the book", () => {
    expect(ask("HUL ko kitna dena hai?").sources).toEqual([]);
    expect(answer({ tool: "dues", supplier: "HUL", item: null }, after(), PRODUCTS).sources).toEqual([]);
    expect(answer({ tool: "problems", supplier: "HUL", item: null }, after(), PRODUCTS).sources).toEqual([]);
  });
  it("gives the total when nobody is named", () => {
    expect(ask("Kul kitna dena hai?").show).toContain("₹4,146");
    expect(answer({ tool: "dues", supplier: null, item: null }, after(), PRODUCTS).show).toContain("₹4,146");
  });
  it("does not answer what it does not know", () => {
    expect(ask("Kal baarish hogi?").sources).toEqual([]);
    expect(ask("Dettol ka rate?").show).toBe("Mere paas iska hisaab nahi hai.");
  });
});

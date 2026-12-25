import { describe, expect, it } from "vitest";
import { checkDelivery } from "./check";
import { parseCount } from "./count";
import { matchProduct } from "./match";
import { readNumber } from "./numbers";
import type { Bill, BillLine, PastRate, Product } from "./types";

const products: Product[] = [
  { id: "surf", name: "Surf Excel 1kg", aliases: ["Surf", "सर्फ", "SURF EXL 1KG"], packSize: 12, color: "#2563eb", shape: "pouch" },
  { id: "maggi", name: "Maggi 70g", aliases: ["Maggi", "मैगी"], packSize: 48, color: "#facc15", shape: "pouch" },
  { id: "parle", name: "Parle-G 80g", aliases: ["Parle G", "पारले जी"], color: "#f59e0b", shape: "box" },
];
const line = (text: string, quantity: number, rate: number, extra: Partial<BillLine> = {}): BillLine =>
  ({ text, quantity, rate, unit: "piece", amount: quantity * rate, ...extra });
const billOf = (lines: BillLine[], total = lines.reduce((n, l) => n + (l.amount ?? 0), 0)): Bill =>
  ({ supplier: "Gupta Agency", number: "G-2", date: "2026-12-24", lines, total });
const past: PastRate[] = [{ productId: "surf", supplier: "Gupta Agency", rate: 120, date: "2026-12-10", billNumber: "G-1" }];
const kinds = (r: ReturnType<typeof checkDelivery>) => r.findings.map((f) => f.kind);

describe("the word do", () => {
  it("means please after a verb, and two after a name", () => {
    for (const text of ["likh do", "wapas kar do", "लिख दो", "band kar do", "rehne do"]) expect(parseCount(text).filter((l) => l.quantity !== null), text).toEqual([]);
    expect(parseCount("Surf do, Maggi teen")).toMatchObject([{ spoken: "surf", quantity: 2 }, { spoken: "maggi", quantity: 3 }]);
    expect(parseCount("do Maggi de do")).toMatchObject([{ spoken: "maggi", quantity: 2 }]);
    expect(parseCount("मैगी दो")).toMatchObject([{ quantity: 2 }]);
  });
});

describe("numbers", () => {
  it.each([["pachaas", 50], ["chalees", 40], ["unnees", 19], ["pachchees", 25], ["attharah", 18], ["baees", 22], ["dus", 10], ["paanch hajar", 5000], ["ek sau pachaas", 150]])("reads %s however it is spelled", (text, value) => {
    expect(readNumber(text.split(" "), 0)?.value).toBe(value);
  });
  it("does not take everyday words for numbers", () => {
    for (const word of ["sath", "dass", "tin", "tel", "batao", "barik", "satya", "chai", "bada", "terah tarikh".split(" ")[1]]) expect(readNumber([word], 0), word).toBeNull();
  });
  it.each([["atharah", 18], ["अठारह", 18], ["dhai sau", 250], ["saade teen sau", 350], ["ek sau pachis", 125], ["do darjan", 24], ["dedh sau", 150], ["do hazaar paanch sau", 2500]])("reads %s", (text, value) => {
    expect(readNumber(text.split(" "), 0)?.value).toBe(value);
  });
});

describe("spoken count", () => {
  it("reads name then number", () => {
    expect(parseCount("Surf 18, Maggi 40, Parle-G 24").map((l) => [l.spoken, l.quantity])).toEqual([["surf", 18], ["maggi", 40], ["parle-g", 24]]);
  });
  it("reads number then name", () => {
    expect(parseCount("18 Surf aur 40 Maggi").map((l) => [l.spoken, l.quantity])).toEqual([["surf", 18], ["maggi", 40]]);
  });
  it("reads Hindi script and words", () => {
    expect(parseCount("सर्फ अठारह, मैगी ४०").map((l) => l.quantity)).toEqual([18, 40]);
  });
  it("keeps the corrected number", () => {
    expect(parseCount("Surf 20 nahi, 18, Maggi 40").map((l) => l.quantity)).toEqual([18, 40]);
  });
  it("keeps the box unit", () => expect(parseCount("Maggi do box")[0]).toMatchObject({ quantity: 2, unit: "case" }));
  it("does not invent a missing number", () => expect(parseCount("Surf, Maggi 40")[0].quantity).toBeNull());
});

describe("names", () => {
  it.each([["surf", "surf"], ["सर्फ", "surf"], ["SURF EXCEL 1 KG", "surf"], ["मैगी", "maggi"], ["PARLE G BISCUIT", "parle"]])("links %s", (text, id) => {
    expect(matchProduct(text, products).product?.id).toBe(id);
  });
  it("does not link an unknown item", () => expect(matchProduct("Colgate", products).product).toBeNull());
  it("pairs an unlisted item with its only line on the bill, and asks when two sizes are printed", () => {
    const line = (text: string, quantity: number, rate: number) => ({ text, quantity, unit: "piece" as const, rate, amount: quantity * rate, free: null });
    const bill = (lines: ReturnType<typeof line>[]) => ({ supplier: "Gupta", number: "1", date: null, lines, total: lines.reduce((n, l) => n + l.amount, 0) }) as Bill;
    const one = checkDelivery(parseCount("Maggi 38"), bill([line("MAGGI 70G", 40, 12)]), [], []);
    expect(one.lines).toHaveLength(1);
    expect(one.findings.map((f) => [f.kind, f.rupees])).toEqual([["short", 24]]);
    expect(one.payable).toBe(456);
    const two = checkDelivery(parseCount("Maggi 38"), bill([line("MAGGI 70G", 40, 12), line("MAGGI 140G", 20, 24)]), [], []);
    expect(two.payable).toBeNull();
  });
  it("offers choices instead of guessing between two sizes", () => {
    const two = [...products, { ...products[0], id: "surf-half", name: "Surf Excel 500g", aliases: ["Surf"] }];
    const match = matchProduct("Surf", two);
    expect(match.product).toBeNull();
    expect(match.choices).toHaveLength(2);
  });
});

describe("delivery check", () => {
  it("finds the two missing packs and the quiet rate rise", () => {
    const result = checkDelivery(parseCount("Surf 18, Maggi 40, Parle-G 24"), billOf([line("SURF EXL 1KG", 20, 125), line("MAGGI 70G", 40, 12), line("PARLE G 80G", 24, 9)]), products, past);
    expect(result.billTotal).toBe(3196);
    expect(result.payable).toBe(2946);
    expect(result.findings.find((f) => f.kind === "short")).toMatchObject({ rupees: 250, evidence: { missing: 2 } });
    expect(result.findings.find((f) => f.kind === "rate_up")).toMatchObject({ rupees: 90, evidence: { lastBill: "G-1" } });
  });
  it("knows a supplier printed in capitals", () => {
    const bill = { ...billOf([line("SURF", 20, 125)]), supplier: "GUPTA AGENCY" };
    expect(kinds(checkDelivery(parseCount("Surf 20"), bill, products, past))).toEqual(["rate_up"]);
  });
  it("stays quiet when everything matches", () => {
    const result = checkDelivery(parseCount("Maggi 40"), billOf([line("MAGGI", 40, 12)]), products, past);
    expect(result.findings).toEqual([]);
    expect(result.payable).toBe(480);
  });
  it("knows two boxes of 48 are 96 pieces", () => {
    expect(checkDelivery(parseCount("Maggi 2 box"), billOf([line("MAGGI", 96, 12)]), products, []).findings).toEqual([]);
  });
  it("asks when the box size is not known", () => {
    const result = checkDelivery(parseCount("Parle-G 2 box"), billOf([line("PARLE G", 48, 9)]), products, []);
    expect(kinds(result)).toEqual(["ask_unit"]);
    expect(result.payable).toBeNull();
  });
  it("notices a missing free pack without charging for it", () => {
    const result = checkDelivery(parseCount("Maggi 10"), billOf([line("MAGGI", 10, 12, { free: 1 })]), products, []);
    expect(result.findings[0]).toMatchObject({ kind: "short", rupees: 0, evidence: { missing: 1, free: 1 } });
    expect(result.payable).toBe(120);
  });
  it("finds a wrong line amount and a wrong total", () => {
    expect(kinds(checkDelivery(parseCount("Maggi 40"), billOf([line("MAGGI", 40, 12, { amount: 580 })]), products, []))).toContain("line_sum");
    expect(kinds(checkDelivery(parseCount("Maggi 40"), billOf([line("MAGGI", 40, 12)], 530), products, []))).toContain("bill_sum");
  });
  it("asks about an item that was billed but not counted", () => {
    const result = checkDelivery(parseCount("Maggi 40"), billOf([line("MAGGI", 40, 12), line("SURF", 5, 120)]), products, []);
    expect(kinds(result)).toEqual(["not_counted"]);
    expect(result.payable).toBeNull();
  });
  it("asks when a rate cannot be read", () => {
    const result = checkDelivery(parseCount("Maggi 40"), billOf([{ ...line("MAGGI", 40, 12), rate: null, amount: null }], 480), products, []);
    expect(kinds(result)).toContain("ask_rate");
    expect(result.payable).toBeNull();
  });
});

it("finds a two-word name written as one", () => {
  const shelf = ["Parle-G", "Parle Monaco", "Surf"].map((name) => ({ id: name, name, aliases: name === "Parle-G" ? ["पारले जी"] : [] })) as never;
  expect(matchProduct("पारलेजी", shelf).product?.id).toBe("Parle-G");
  expect(matchProduct("parleg", shelf).product?.id).toBe("Parle-G");
});

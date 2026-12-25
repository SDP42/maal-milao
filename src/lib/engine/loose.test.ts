import { describe, expect, it } from "vitest";
import { politeLine, resultLine } from "@/lib/speech/lines";
import { checkDelivery } from "./check";
import { parseCount } from "./count";
import { otherNames, sizeIn } from "./loose";
import { matchProduct } from "./match";
import { readNumber } from "./numbers";
import type { Bill, BillLine, PastRate, Product } from "./types";

const read = (text: string) => parseCount(text).map((l) => [l.spoken, l.quantity, l.unit]);
const line = (text: string, quantity: number, unit: BillLine["unit"], rate: number): BillLine => ({ text, quantity, unit, rate, amount: quantity * rate, free: null });
const bill = (...lines: BillLine[]): Bill => ({ supplier: "Gupta", number: "1", date: "2026-12-24", lines, total: lines.reduce((n, l) => n + (l.amount ?? 0), 0) });
const check = (said: string, b: Bill, products: Product[] = [], past: PastRate[] = []) => checkDelivery(parseCount(said), b, products, past);

describe("numbers said with a part", () => {
  it.each([["sava do", 2.25], ["paune paanch", 4.75], ["saadhe 3", 3.5], ["sava sau", 125], ["paune do sau", 175], ["sava do hazaar", 2250], ["48 point 5", 48.5], ["adtalis point paanch", 48.5], ["सवा दो", 2.25]])("reads %s", (text, value) => {
    expect(readNumber(text.split(" "), 0)?.value).toBe(value);
  });
  it("does not take sava alone for a number", () => expect(readNumber(["sava"], 0)).toBeNull());
});

describe("spoken weights", () => {
  it.each([
    ["Cheeni 48 kilo", [["cheeni", 48, "kg"]]], ["Cheeni 48kg, Surf 18", [["cheeni", 48, "kg"], ["surf", 18, "unknown"]]],
    ["48 kilo cheeni aur 25 kilo chawal", [["cheeni", 48, "kg"], ["chawal", 25, "kg"]]], ["Cheeni 48.5 kilo aur chawal 25 kg", [["cheeni", 48.5, "kg"], ["chawal", 25, "kg"]]],
    ["चीनी 48 किलो, सर्फ 18", [["चीनी", 48, "kg"], ["सर्फ", 18, "unknown"]]], ["dal 5 kilo 500 gram", [["dal", 5.5, "kg"]]], ["aadha kilo jeera", [["jeera", 0.5, "kg"]]],
    ["do quintal gehun", [["gehun", 200, "kg"]]], ["tel 15 litre", [["tel", 15, "litre"]]], ["chawal 2 bori", [["chawal", 2, "sack"]]], ["cheeni 50 nahi, 48 kilo", [["cheeni", 48, "kg"]]],
  ])("reads %s", (text, lines) => expect(read(text)).toEqual(lines));
  it("keeps the size of a packet in its name", () => {
    expect(read("Surf 1 kg 18, Maggi 70g 40")).toEqual([["surf 1kg", 18, "unknown"], ["maggi 70g", 40, "unknown"]]);
    expect(read("1 kg Surf 18")).toEqual([["surf 1kg", 18, "unknown"]]);
  });
});

describe("names of plain goods", () => {
  it("links what the owner says to what the bill prints", () => {
    const shelf = [{ id: "sugar", name: "Sugar", aliases: [], color: "", shape: "box" as const }, { id: "rice", name: "BASMATI RICE 25KG", aliases: [], color: "", shape: "box" as const }];
    expect(matchProduct("cheeni", shelf).product?.id).toBe("sugar");
    expect(matchProduct("चावल", shelf).product?.id).toBe("rice");
  });
  it("does not take one oil or dal for another", () => {
    const shelf = [{ id: "oil", name: "Fortune Oil 1L", aliases: ["Fortune oil", "Tel"], color: "", shape: "bottle" as const }, { id: "mustard", name: "Engine Mustard Oil", aliases: [], color: "", shape: "bottle" as const }];
    expect(matchProduct("sarson tel", shelf.slice(0, 1))).toMatchObject({ product: null, choices: [] });
    expect(matchProduct("sarson tel", shelf).product?.id).toBe("mustard");
    expect(matchProduct("tel", shelf.slice(0, 1)).product?.id).toBe("oil");
  });
  it("leaves branded names alone", () => { expect(otherNames("SUGAR FREE BISCUIT")).toEqual([]); expect(otherNames("Parle-G 80g")).toEqual([]); });
  it("reads the size in a name", () => { expect(sizeIn("SUGAR 50 KG")).toEqual({ unit: "kg", value: 50 }); expect(sizeIn("MAGGI 70G")).toEqual({ unit: "kg", value: 0.07 }); expect(sizeIn("Surf")).toBeNull(); });
});

describe("goods by weight at the door", () => {
  const forms: [string, BillLine][] = [
    ["a weight and a rate for a kilo", line("SUGAR", 50, "kg", 42)], ["the weight printed twice", line("SUGAR 50 KG", 50, "piece", 42)],
    ["one sack and a rate for the sack", line("SUGAR 50KG", 1, "sack", 2100)], ["one packet of 50 kilos", line("SUGAR 50KG", 1, "piece", 2100)], ["no unit at all", line("CHEENI", 50, "unknown", 42)],
  ];
  it.each(forms)("finds two kilos missing with %s", (_, l) => {
    const r = check("Cheeni 48 kilo", bill(l));
    expect(r.findings.map((f) => [f.kind, f.rupees, f.evidence.missing, f.evidence.unit])).toEqual([["short", 84, 2, "kg"]]);
    expect(r.payable).toBe(2016);
    expect(r.lines[0]).toMatchObject({ counted: 48, billed: 50, unit: "kg", rate: 42 });
  });
  it("remembers what the owner called it, so the count shows beside the bill's name", () => {
    expect(check("Cheeni 48 kilo", bill(line("SUGAR M-30 LOOSE", 50, "kg", 42))).lines[0]).toMatchObject({ item: "SUGAR M-30 LOOSE", said: "cheeni", counted: 48 });
    expect(check("SUGAR 48 kilo", bill(line("CHEENI", 50, "kg", 42))).lines[0].said).toBe("sugar");
  });
  it("speaks in kilos, not packets", () => {
    const r = check("Cheeni 48.5 kilo", bill(line("SUGAR", 50, "kg", 42)));
    expect(resultLine(r, [], "busy").show).toBe("Rukiye. Bill mein SUGAR 50 kilo hai, aaya 48.5 kilo.");
    expect(politeLine(r, [])?.show).toBe("Bhaiya, SUGAR 1.5 kilo kam hai. Baaki de dijiye, ya bill ₹2,037 ka kar dijiye.");
    expect(politeLine(r, [])?.hi).toContain("1.5 किलो कम है");
  });
  it("lets a small scale difference pass", () => expect(check("Cheeni 49.95 kilo", bill(line("SUGAR", 50, "kg", 42))).findings).toEqual([]));
  it("compares sacks as sacks", () => expect(check("chawal 2 bori", bill(line("RICE 25KG", 3, "sack", 1200))).findings.map((f) => [f.kind, f.rupees])).toEqual([["short", 1200]]));
  it("asks what a sack weighs when the bill gives only kilos", () => {
    const r = check("cheeni 2 bori", bill(line("SUGAR", 100, "kg", 42)));
    expect(r.findings[0].kind).toBe("ask_unit"); expect(r.payable).toBeNull();
    expect(resultLine(r, [], "busy").show).toContain("ek bori mein kitne kilo hain?");
  });
  it("uses the answer about one sack, even for goods the shop never listed", () => {
    const r = checkDelivery(parseCount("cheeni 2 bori"), bill(line("SUGAR", 105, "kg", 42)), [], [], { sizes: { SUGAR: 50 } });
    expect(r.findings.map((f) => [f.kind, f.evidence.missing, f.rupees])).toEqual([["short", 5, 210]]);
    expect(r.payable).toBe(4200);
  });
  it("rounds a rate for one kilo only where it is shown", () => {
    const r = check("chawal 57 kilo", bill(line("RICE 30KG", 2, "sack", 1475)));
    expect(r.lines[0]).toMatchObject({ billed: 60, counted: 57, rate: 49.17 });
    expect([r.findings[0].rupees, r.payable]).toEqual([147.5, 2802.5]);
  });
  it("turns kilos into packets when they fit", () => {
    const r = check("atta 45 kilo", bill(line("ATTA 5KG", 10, "piece", 210)));
    expect(r.findings[0]).toMatchObject({ kind: "short", rupees: 210, evidence: { counted: 9, billed: 10, missing: 1 } });
  });
  it("asks for the count when only the packet's name was said", () => expect(check("Surf 1 kg", bill(line("SURF 1KG", 20, "piece", 125))).findings[0].kind).toBe("ask_quantity"));
  it("checks a whole grain bill, said in Hindi and printed in English", () => {
    const b = bill(line("SUGAR M-30 LOOSE", 50, "kg", 42), line("BASMATI RICE 25KG", 2, "sack", 1450), line("TOOR DAL", 30, "kg", 118), line("MUSTARD OIL 1L", 12, "piece", 148));
    const r = check("Cheeni 48 kilo, chawal 2 bori, toor dal 30 kilo, sarson tel 12", b, [{ id: "oil", name: "Fortune Oil 1L", aliases: ["Tel"], color: "", shape: "bottle" }]);
    expect(r.findings.map((f) => [f.kind, f.item, f.rupees])).toEqual([["short", "SUGAR M-30 LOOSE", 84]]);
    expect([r.billTotal, r.payable]).toEqual([10316, 10232]);
  });
  it("asks when two kinds of sugar are printed", () => {
    const r = check("cheeni 40 kilo", bill(line("SUGAR M-30", 50, "kg", 42), line("SUGAR S-30", 50, "kg", 44)));
    expect(r.payable).toBeNull();
  });
  it("never compares a rate for a kilo with a rate for a sack", () => {
    const sugar: Product = { id: "sugar", name: "Sugar", aliases: [], color: "", shape: "box" };
    const past = (rate: number, unit?: "kg"): PastRate[] => [{ productId: "sugar", supplier: "Gupta", rate, date: "2026-12-01", billNumber: "0", ...(unit ? { unit } : {}) }];
    expect(check("cheeni 50 kilo", bill(line("SUGAR", 50, "kg", 42)), [sugar], past(41)).findings).toEqual([]);
    expect(check("cheeni 50 kilo", bill(line("SUGAR", 50, "kg", 42)), [sugar], past(41, "kg")).findings.map((f) => [f.kind, f.rupees])).toEqual([["rate_up", 50]]);
  });
});

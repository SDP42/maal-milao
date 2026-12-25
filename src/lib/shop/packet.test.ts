import { describe, expect, it } from "vitest";
import { checkDelivery } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import type { Forecaster } from "@/lib/ml/forecast";
import { politeLine, resultLine } from "@/lib/speech/lines";
import { DEMO_BOOK, makeDelivery, pastRates, type Book } from "./book";
import { checkPacket, goodUntil, netOf, packetLine, printedDate, SAMPLE_PACKET, spanIn, type Label } from "./packet";
import { PRODUCTS, SAMPLE_BILL, SAMPLE_COUNT } from "./sample";

const NOW = new Date("2026-12-25T06:00:00Z");
const label = (l: Partial<Label>): Label => ({ name: null, net: null, mrp: null, expiry: null, made: null, within: null, ...l });
/** Sells the same number every day, so the sums can be checked by hand. */
const steady = (perDay: number) => ({ forecast: () => ({ daily: Array(14).fill(perDay), total: perDay * 14, upper: perDay * 14 }) }) as unknown as Forecaster;
const shop = (book: Partial<Book> = {}, model: Forecaster | null = steady(10)) => ({ book: { ...DEMO_BOOK, sales: [], expiry: [], shelf: [{ productId: "parle", pieces: 30, at: "2026-12-24T10:00:00.000Z" }], deliveries: [], ...book }, products: PRODUCTS, model, now: NOW });
const parle = { productId: "parle", came: 24, rate: 9 };
const until = (date: string | null) => ({ label: label({}), date });

describe("dates printed on Indian packets", () => {
  it("reads the day first", () => {
    for (const text of ["30/06/26", "30.06.2026", "30-6-26", "30 JUN 26", "30JUN2026", "EXP: 30 June 2026", "300626", "30062026", "2026-06-30", "JUN 30 2026", "EXP 30/06/26 10:45"]) expect(printedDate(text), text).toBe("2026-06-30");
  });
  it("takes the last day of a month for an expiry and the first for a packing date", () => {
    for (const text of ["JUN 2026", "JUN 26", "06/2026", "06/26", "JUNE-26"]) expect([printedDate(text), printedDate(text, false)], text).toEqual(["2026-06-30", "2026-06-01"]);
    expect(printedDate("FEB 2028")).toBe("2028-02-29");
  });
  it("gives nothing rather than a guess", () => {
    for (const text of [null, "", "06/30/26", "31/02/26", "30/06", "S12B", "13/2026", "12/11/10", "MARKETED BY 26"]) expect(printedDate(text), String(text)).toBeNull();
  });
  it("reads how long goods last", () => {
    expect(["BEST BEFORE SIX MONTHS FROM PACKAGING", "Best before 6 months from mfg", "180 DAYS", "USE WITHIN 2 YEARS", "TWENTY FOUR MONTHS", "BEST BEFORE 6 (SIX) MONTHS", "12-MONTHS", "FRESH", null].map(spanIn))
      .toEqual([{ months: 6 }, { months: 6 }, { days: 180 }, { months: 24 }, { months: 24 }, { months: 6 }, { months: 12 }, null, null]);
  });
  it("counts from the packing date when no expiry is printed", () => {
    expect(goodUntil(SAMPLE_PACKET)).toEqual({ date: "2026-12-30", worked: true });
    expect(goodUntil(label({ made: "31/08/26", within: "SIX MONTHS" }))?.date).toBe("2027-02-28");
    expect(goodUntil(label({ made: "JUN 26", within: "6 MONTHS" }))?.date).toBe("2026-12-01");
    expect(goodUntil(label({ made: "01/12/26", within: "45 DAYS" }))?.date).toBe("2027-01-15");
    expect(goodUntil(label({ made: "01/06/26", expiry: "31/05/27" }))).toEqual({ date: "2027-05-31", worked: false });
  });
  it("asks when the print does not add up", () => {
    expect(goodUntil(label({ made: "30/06/26" }))).toBeNull();
    expect(goodUntil(label({ within: "SIX MONTHS" }))).toBeNull();
    expect(goodUntil(label({ made: "30/06/26", expiry: "30/05/26" }))).toBeNull();
  });
  it("reads the weight, unless two are printed", () => {
    expect(["80 g", "1 KG", "500ml", "1 L", "NET WT. 75 G", "60 g + 20 g EXTRA = 80 g", "60 g + 20 g", "24 N", null].map(netOf)).toEqual([80, 1000, 500, 1000, 75, 80, null, null, null]);
  });
});

describe("will it sell before its date", () => {
  it("lets the older stock sell first", () => {
    // Four days sell 40. The 30 on the shelf go first, so 10 of the 24 new ones sell.
    expect(checkPacket(shop(), parle, until("2026-12-29"))).toMatchObject({ days: 4, before: 30, came: 24, sells: 40, left: 14 });
    expect(checkPacket(shop(), parle, until("2026-12-26"))).toMatchObject({ sells: 10, left: 24 });
    expect(checkPacket(shop(), parle, until("2027-01-30"))).toMatchObject({ sells: 360, left: 0 });
  });
  it("does not make them wait behind stock that keeps longer", () => {
    const later = (pieces: number | null) => ({ expiry: [{ id: "a", productId: "parle", date: "2027-03-01", pieces }] });
    expect(checkPacket(shop(later(null)), parle, until("2026-12-29"))).toMatchObject({ before: 0, left: 0 });
    expect(checkPacket(shop(later(20)), parle, until("2026-12-27"))).toMatchObject({ before: 10, sells: 20, left: 14 });
    expect(checkPacket(shop({ expiry: [{ id: "a", productId: "parle", date: "2026-12-28", pieces: null }] }), parle, until("2026-12-29"))).toMatchObject({ before: 30, left: 14 });
  });
  it("refuses goods whose date has passed, and admits when sales are not known", () => {
    expect(checkPacket(shop(), parle, until("2026-12-24"))).toMatchObject({ days: -1, left: 24 });
    expect(checkPacket(shop({}, null), parle, until("2026-12-29"))).toMatchObject({ sells: null, left: null });
    expect(checkPacket(shop(), { ...parle, productId: null }, until("2026-12-29"))).toMatchObject({ sells: null, left: null });
    expect(checkPacket(shop(), parle, until(null))).toMatchObject({ days: null, left: null });
  });
  it("notices a price above the MRP and a packet that shrank", () => {
    const packs = [{ at: "2026-11-01T00:00:00.000Z", productId: "parle", grams: 100, mrp: 10 }];
    expect(checkPacket(shop({ packs }), parle, { label: SAMPLE_PACKET, date: "2026-12-30" })).toMatchObject({ net: 80, mrp: 10, over: null, shrunk: { dearer: 25 } });
    expect(checkPacket(shop(), parle, { label: label({ mrp: 5 }), date: null }).over).toBe("price");
    expect(checkPacket(shop(), { productId: "maggi", came: 4, rate: 15 }, { label: label({ mrp: 14 }), date: null }).over).toBe("rate");
    expect(checkPacket(shop({ packs: [{ ...packs[0], grams: 80 }] }), parle, { label: SAMPLE_PACKET, date: null }).shrunk).toBeNull();
  });
  it("says why, and asks only when something should go back", () => {
    const say = (date: string | null, model: Forecaster | null = steady(10)) => packetLine(checkPacket(shop({}, model), parle, until(date)), "पारले जी", "Parle-G").show;
    expect(say("2026-12-29")).toBe("Rukiye. Parle-G 29 December tak hai. 30 pehle se rakhe hain aur tab tak lagbhag 40 bikenge. Naye mein se 14 wapas kar dein?");
    expect(say("2027-01-30")).toBe("Parle-G 30 January tak hai. Tab tak bik jayega.");
    expect(say("2026-12-20")).toBe("Rukiye. Parle-G ki tareekh 20 December ko nikal chuki hai. 24 wapas kar dein?");
    expect(say("2026-12-29", null)).toBe("Parle-G 29 December tak hai, 4 din. Iski bikri likhi nahi hai, isliye aap dekh lijiye.");
    expect(say(null)).toBe("Parle-G ki tareekh saaf nahi dikhi. Khud likh dijiye.");
  });
});

describe("goods handed back at the door", () => {
  const check = (back: Record<string, { pieces: number; date: string }>, deals?: Parameters<typeof checkDelivery>[4]) => checkDelivery(parseCount(SAMPLE_COUNT), SAMPLE_BILL, PRODUCTS, pastRates(DEMO_BOOK), { ...deals, back });
  it("takes only those pieces off the bill", () => {
    const r = check({ parle: { pieces: 24, date: "2026-12-30" } });
    expect(r.payable).toBe(2946 - 24 * 9);
    expect(r.findings.find((f) => f.kind === "hand_back")).toMatchObject({ rupees: 216, evidence: { pieces: 24 } });
    expect(check({ parle: { pieces: 10, date: "2026-12-30" } }).payable).toBe(2946 - 90);
    expect(check({}).payable).toBe(2946);
  });
  it("never hands back more than came, and never takes a missing piece off twice", () => {
    expect(check({ parle: { pieces: 99, date: "2026-12-30" } }).payable).toBe(2946 - 216);
    // 20 billed, 18 came: 2 are off already, so returning all 18 takes off 18.
    expect(check({ surf: { pieces: 18, date: "2026-12-30" } }).payable).toBe(2946 - 18 * 125);
  });
  it("keeps only what stays in the stock, and says so to the supplier", () => {
    const r = check({ parle: { pieces: 20, date: "2026-12-30" } });
    expect(makeDelivery(SAMPLE_BILL, r, null).items.find((i) => i.productId === "parle")?.pieces).toBe(4);
    expect(politeLine(r, PRODUCTS)?.show).toBe("Bhaiya, Surf 2 kam hain. Parle-G ki tareekh 30 December hai. 20 wapas le jaiye. Bill ₹2,766 ka kar dijiye.");
    expect(resultLine(r, PRODUCTS, "busy").show).toContain("Bill mein Surf 20 hai, aapne 18 gine.");
  });
  it("counts an agreed rate only for the pieces that stay", () => {
    const deals = [{ supplier: "Gupta Agency", productId: "surf", item: "Surf 1kg", rate: 118, buy: null, free: null, ordered: null, at: "2026-12-24T05:00:00.000Z" }];
    const r = check({ surf: { pieces: 8, date: "2026-12-30" } }, { deals });
    expect([r.payable, r.agreed]).toEqual([2946 - 8 * 125, 2946 - 8 * 125 - 10 * 7]);
    expect(check({ surf: { pieces: 18, date: "2026-12-30" } }, { deals }).findings.some((f) => f.kind === "rate_deal")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { checkDelivery } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import { politeLine } from "@/lib/speech/lines";
import { SAMPLE_BOOK as book, makeDelivery, pastRates } from "./book";
import { brief, daysTo, orders, orderText, records } from "./brief";
import { SAMPLE_FEEDBACK, shopCode } from "./feedback";
import { HelperCount } from "./inbox";
import { PRODUCTS, SAMPLE_BILL, SAMPLE_COUNT } from "./sample";
import { makeSlip, openSlip, packSlip } from "./slip";

const now = new Date("2026-12-24T04:00:00Z");
const result = checkDelivery(parseCount("Surf 18, Maggi 40, Parle-G 24"), SAMPLE_BILL, PRODUCTS, pastRates(book));

describe("morning brief", () => {
  it("says what is due, finished and complained about", () => {
    const line = brief(book, SAMPLE_FEEDBACK, 1, PRODUCTS, now);
    expect(line.show).toContain("Shree Traders ke ₹1,200, 2 din mein dene hain.");
    expect(line.show).toContain("Colgate 100g mangana hai.");
    expect(line.show).toContain("1 ginti");
    expect(line.show).toContain("1 grahak ne kharab maal");
  });
  it("says nothing is left when the book is clear", () => expect(brief({ deliveries: [], payments: [], finished: [] }, [], 0, PRODUCTS, now).show).toBe("Aaj koi kaam baaki nahi hai."));
  it("counts days on the Indian calendar", () => {
    expect(daysTo("2026-12-25", new Date("2026-12-24T20:00:00Z"))).toBe(0);
    expect(daysTo("2026-12-23", now)).toBe(-1);
  });
});

describe("orders and records", () => {
  it("groups finished items by who brought them last", () => {
    const [o] = orders(book, SAMPLE_FEEDBACK);
    expect(o).toMatchObject({ supplier: "Shree Traders", lines: [{ item: "Colgate 100g", pieces: 12, why: "Khatam, 1 grahak ne maanga" }] });
    expect(orderText(o)).toContain("Colgate 100g: 12");
  });
  it("lists short deliveries and rate changes", () => {
    const all = records({ ...book, deliveries: [makeDelivery(SAMPLE_BILL, result, null, now), ...book.deliveries] });
    expect(all.find((r) => r.supplier === "Gupta Agency")).toMatchObject({ deliveries: 2, short: 1, rupees: 250, rates: [{ item: "Surf 1kg", from: 120, to: 125 }] });
  });
});

describe("links for other people", () => {
  it("carries the slip in the link, with Hindi intact", () => {
    const slip = makeSlip(SAMPLE_BILL, result, politeLine(result, PRODUCTS));
    expect(slip.rows.map((r) => r.item)).toEqual(["Surf 1kg"]);
    expect(openSlip(packSlip(slip))).toEqual(slip);
    expect(openSlip("not-a-slip")).toBeNull();
    // Pieces handed back and money owed from before are on it too, or the lower amount would look wrong to him.
    const less = checkDelivery(parseCount(SAMPLE_COUNT), SAMPLE_BILL, PRODUCTS, [], { back: { maggi: { pieces: 5, date: null } }, owed: [{ id: "c1", productId: "surf", item: "Surf 1kg", pieces: 2, rupees: 240 }] });
    const full = openSlip(packSlip(makeSlip(SAMPLE_BILL, less, null)))!;
    expect(full.rows.map((r) => [r.item, r.back])).toEqual([["Surf 1kg", undefined], ["Maggi 70g", 5]]);
    expect([full.old, full.payable]).toEqual([[{ item: "Surf 1kg", pieces: 2, rupees: 240 }], 2946 - 5 * 12 - 240]);
    expect(openSlip(btoa(JSON.stringify({ ...full, old: [{ item: 1 }] })))).toBeNull();
    expect(openSlip(packSlip(makeSlip(SAMPLE_BILL, less, null, "gu-IN")))?.lang).toBe("gu-IN");
    expect(openSlip(packSlip({ ...full, lang: "xx" as "gu-IN" }))).toBeNull();
  });
  it("gives each person a different code", async () => {
    const codes = await Promise.all([shopCode("k"), shopCode("k", "count"), shopCode("k", "slip")]);
    expect(new Set(codes).size).toBe(3);
  });
  it("refuses a helper count that carries a price", () => {
    const body = HelperCount.parse({ name: "Raju", lines: [{ spoken: "Surf", quantity: 18, unit: "piece", rate: 125 }] });
    expect(JSON.stringify(body)).not.toContain("125");
  });
});

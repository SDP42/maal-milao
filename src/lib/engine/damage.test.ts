import { describe, expect, it } from "vitest";
import { checkDelivery, type Back } from "./check";
import { parseCount } from "./count";
import { damagedIn } from "./damage";
import { politeLine } from "@/lib/speech/lines";
import { DEMO_BOOK, makeDelivery, pastRates } from "@/lib/shop/book";
import { PRODUCTS, SAMPLE_BILL, SAMPLE_COUNT } from "@/lib/shop/sample";

const bad = (spoken: string, quantity: number) => [{ spoken, quantity }];
describe("torn pieces said while counting", () => {
  it("goes with the item just counted, or the one named beside it", () => {
    expect(damagedIn("Surf 18, do phate hue")).toEqual({ rest: "Surf 18", bad: bad("surf", 2) });
    expect(damagedIn("Surf 18 do phate hue, Maggi 40")).toEqual({ rest: "surf 18, Maggi 40", bad: bad("surf", 2) });
    expect(damagedIn("do Surf toote hain")).toEqual({ rest: "", bad: bad("surf", 2) });
    expect(damagedIn("Maggi 40 mein se 3 kharab")).toEqual({ rest: "maggi 40", bad: bad("maggi", 3) });
    expect(damagedIn("Surf ke do packet phat gaye")).toEqual({ rest: "", bad: bad("surf", 2) });
    expect(damagedIn("सर्फ अठारह, दो फटे हुए")).toMatchObject({ bad: [{ quantity: 2 }] });
    expect(damagedIn("Surf 18, 1 leak aur Maggi 40, 3 toote")).toEqual({ rest: "Surf 18, Maggi 40", bad: [...bad("surf", 1), ...bad("maggi", 3)] });
  });
  it("hears a hundred with two torn, not a hundred and two torn", () => {
    expect(damagedIn("Surf sau do phate")).toEqual({ rest: "surf sau", bad: bad("surf", 2) });
  });
  it("leaves everything else alone", () => {
    expect(damagedIn("Surf 18, Maggi 40")).toEqual({ rest: "Surf 18, Maggi 40", bad: [] });
    expect(damagedIn("Surf kharab hai").bad).toEqual([]);
    expect(damagedIn("do phate hue").bad).toEqual([]);
  });
});

const check = (known: Parameters<typeof checkDelivery>[4], count = SAMPLE_COUNT) => checkDelivery(parseCount(count), SAMPLE_BILL, PRODUCTS, pastRates(DEMO_BOOK), known);
describe("torn goods and old dues on the bill", () => {
  it("takes torn pieces off, along with the missing ones", () => {
    const r = check({ back: { surf: { pieces: 2, date: null, torn: 2 } } });
    // 20 billed, 18 came, 2 of them torn: 16 are paid for.
    expect(r.payable).toBe(3196 - 4 * 125);
    expect(politeLine(r, PRODUCTS)?.show).toBe("Bhaiya, Surf 2 kam hain. Surf 2 kharab hain, wapas le jaiye. Bill ₹2,696 ka kar dijiye.");
    expect(makeDelivery(SAMPLE_BILL, r, null).items[0].pieces).toBe(16);
  });
  it("calls goods damaged only when the owner said so", () => {
    const says = (back: Back) => politeLine(check({ back: { parle: back } }), PRODUCTS)?.show;
    expect(says({ pieces: 4, date: null })).toBe("Bhaiya, Surf 2 kam hain. Parle-G 4 wapas le jaiye. Bill ₹2,910 ka kar dijiye.");
    expect(says({ pieces: 10, date: "2026-12-30", torn: 4 })).toBe("Bhaiya, Surf 2 kam hain. Parle-G 4 kharab hain, wapas le jaiye. Parle-G ki tareekh 30 December hai. 6 wapas le jaiye. Bill ₹2,856 ka kar dijiye.");
  });
  it("finds torn goods that are not on the shop's list", () => {
    const bill = { ...SAMPLE_BILL, total: 500, lines: [{ text: "HARPIC 500ML", quantity: 5, unit: "piece" as const, rate: 100, amount: 500, free: null }] };
    expect(checkDelivery(parseCount("harpic 5"), bill, PRODUCTS, [], { back: { harpic: { pieces: 1, date: null } } }).payable).toBe(400);
  });
  it("takes an old due off once, and never below zero", () => {
    const old = { id: "c1", productId: "surf", item: "Surf 1kg", pieces: 2, rupees: 240 };
    const r = check({ owed: [old] });
    expect(r.payable).toBe(2946 - 240);
    expect(r.findings.find((f) => f.kind === "old_claim")).toMatchObject({ rupees: 240, evidence: { id: "c1", pieces: 2 } });
    expect(politeLine(r, PRODUCTS)?.show).toBe("Bhaiya, Surf 2 kam hain. Pichhli baar ke ₹240 bhi baaki hain. Bill ₹2,706 ka kar dijiye.");
    expect(check({ owed: [{ ...old, rupees: 9999 }] }).payable).toBe(2946);
  });
});

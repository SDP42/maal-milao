import { describe, expect, it } from "vitest";
import { ask, quickCall } from "@/lib/agent/run";
import type { Shop } from "@/lib/agent/tools";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { asHindi, forRules, inHindiLetters } from "./hindi";

const shop = { book: SAMPLE_BOOK, products: PRODUCTS, model: null, now: new Date("2026-12-26T06:00:00Z"), feedback: [], orders: [] } as unknown as Shop;
const tool = (q: string) => { const h = asHindi(q); return h && quickCall(h, shop)?.tool; };

describe("Gujarati and Marathi on the phone", () => {
  it.each([
    ["આજે કેટલું વેચાણ થયું?", "sales"], ["આજનું વેચાણ કેટલું છે?", "sales"], ["આજે કેટલો નફો થયો?", "profit"], ["શ્રી ટ્રેડર્સને કેટલા પૈસા આપવાના છે?", "dues"],
    ["સર્ફ કેટલા બચ્યા છે?", "stock"], ["શું મંગાવવાનું છે?", "order_plan"], ["દુકાન બંધ કરો", "automate"], ["કયો માલ એક્સપાયર થશે?", "expiry"],
    ["आज किती विक्री झाली?", "sales"], ["आज किती नफा झाला?", "profit"], ["श्री ट्रेडर्सला किती पैसे द्यायचे आहेत?", "dues"],
    ["सर्फ किती शिल्लक आहे?", "stock"], ["काय मागवायचे आहे?", "order_plan"], ["दुकान बंद करा", "automate"], ["कोणता माल एक्सपायर होणार आहे?", "expiry"],
  ])("%s", (q, want) => expect([asHindi(q), tool(q)]).toEqual([asHindi(q), want]));
  it("leaves Hindi, English and other languages alone", () => {
    for (const q of ["आज कितनी बिक्री हुई?", "How much did we sell today?", "இன்று எவ்வளவு விற்பனை?", "Surf 18"]) expect(asHindi(q)).toBeNull();
  });
  it("prefers the service's own translation", () => {
    expect(forRules("How much was the sale today?", "આજે કેટલું વેચાણ થયું?")).toBe("How much was the sale today?");
    expect(forRules("આજે કેટલું વેચાણ થયું?", "આજે કેટલું વેચાણ થયું?")).toMatch(/बिक्री/);
  });
  it("writes Gujarati in Hindi letters for a Hindi voice, figures kept", () => {
    expect(inHindiLetters("આજે ₹1,200 નું વેચાણ થયું", "gu-IN")).toBe("आजे ₹1,200 नुं वेचाण थयुं");
    expect(inHindiLetters("૧૮ સર્ફ", "gu-IN")).toBe("18 सर्फ");
  });
  it("answers with no online AI at all", async () => {
    const down = { think: async () => null };
    const got = await ask(asHindi("આજે કેટલું વેચાણ થયું?")!, [], shop, down, "gu-IN", "આજે કેટલું વેચાણ થયું?");
    expect(got?.trail).toEqual(["sales"]);
  });
});

it("uses the owner's own words when the English translation is not understood", async () => {
  const got = await ask("The sum for the day, please tell?", [], shop, { think: async () => null }, "mr-IN", "आज किती नफा झाला?");
  expect(got?.trail).toEqual(["profit"]);
});
it.each([["How much money do I have to give to Shree Traders?", "dues"], ["Surf, how much is left?", "stock"], ["How much profit was made today?", "profit"], ["What should I order?", "order_plan"]])("%s", (q, want) => expect(quickCall(q, shop)?.tool).toBe(want));

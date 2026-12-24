import { describe, expect, it } from "vitest";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { SAMPLE_FEEDBACK } from "@/lib/shop/feedback";
import { PRODUCTS } from "@/lib/shop/sample";
import { ask, isGrounded, offlineCall, reflex, plainSale } from "./run";
import { runTool, type Shop } from "./tools";
import { Call, Step } from "./types";

const shop: Shop = { book: SAMPLE_BOOK, feedback: SAMPLE_FEEDBACK, products: PRODUCTS, model: train(sampleSales(), dateAt), now: new Date("2026-12-24T06:00:00Z"), waiting: 0 };
const call = (c: Record<string, unknown>) => Call.parse(c);
const scripted = (...steps: Record<string, unknown>[]) => { let i = 0; return { think: async () => (steps[i] ? Step.parse(steps[i++]) : null) }; };

describe("tools", () => {
  it("proposes a sale with our prices and writes nothing", async () => {
    const f = await runTool(call({ tool: "sell", lines: [{ item: "maggi", pieces: 2 }, { item: "सर्फ", pieces: 1 }] }), shop);
    expect(f.action).toMatchObject({ do: "sell", total: 168, pay: "cash" });
  });
  it("puts a sale on credit when a customer is named", async () => expect((await runTool(call({ tool: "sell", customer: "Ramesh", pay: "cash", lines: [{ item: "maggi", pieces: 2 }] }), shop)).action).toMatchObject({ pay: "khata", customer: "Ramesh" }));
  it("asks instead of guessing", async () => {
    expect((await runTool(call({ tool: "credit", customer: "Ramesh" }), shop)).action).toBeNull();
    expect((await runTool(call({ tool: "sell", lines: [{ item: "Dettol", pieces: 2 }] }), shop)).action).toBeNull();
    expect((await runTool(call({ tool: "dues", supplier: "HUL" }), shop)).sources).toEqual([]);
  });
  it("records a repayment as money coming back", async () => expect((await runTool(call({ tool: "credit", customer: "ramesh", amount: 100, direction: "paid" }), shop)).action).toEqual({ do: "credit", customer: "Ramesh", amount: -100 }));
  it("does not invent a khata", async () => expect((await runTool(call({ tool: "khata", customer: "Vijay" }), shop)).facts).toEqual({ found: false }));
});

describe("agent loop", () => {
  it("rejects an answer with a figure no lookup returned", async () => {
    const r = await ask("Ramesh ka hisaab?", [], shop, scripted({ kind: "calls", calls: [{ tool: "khata", customer: "Ramesh" }], enough: false }, { kind: "answer", hi: "रमेश पर 999 रुपये हैं।", show: "Ramesh par ₹999 hain." }));
    expect(r?.say.show).toBe("Ramesh par ₹240 baaki hain.");
  });
  it("refuses an answer that skipped the lookups", async () => expect((await ask("GST kitna hai?", [], shop, scripted({ kind: "answer", hi: "18 प्रतिशत", show: "18 percent" })))?.say.show).toContain("nahi pata"));
  it("joins two lookups and keeps both sources", async () => {
    const r = await ask("Kise kitna dena hai aur kisse lena hai?", [], shop, scripted({ kind: "calls", calls: [{ tool: "dues" }, { tool: "khata" }] }, { kind: "answer", hi: "देना 1200, लेना 396।", show: "Dena ₹1,200, lena ₹396." }));
    expect(r?.say.show).toBe("Dena ₹1,200, lena ₹396.");
    expect(r?.sources.length).toBeGreaterThan(1);
  });
  it("answers common questions on the phone, and steps aside for an unknown name", () => {
    expect(reflex("Shree Traders ko kitna dena hai?", shop)).toMatchObject({ tool: "dues", supplier: "Shree Traders" });
    expect(reflex("Ramesh par kitna udhaar hai?", shop)).toMatchObject({ tool: "khata", customer: "Ramesh" });
    expect(reflex("HUL ko kitna dena hai?", shop)).toBeNull();
    expect(reflex("Vijay par kitna udhaar hai?", shop)).toBeNull();
  });
  it("stays quiet when nobody is talking to it", async () => expect(await ask("arre bhai kaise ho", [], shop, scripted({ kind: "ignore" }))).toBeNull());
  it("still works offline", async () => {
    expect((await ask("Shree Traders ko kitna dena hai?", [], shop, scripted()))?.say.show).toContain("₹1,200");
    expect(offlineCall("Maggi 2 becha")).toMatchObject({ tool: "sell", lines: [{ item: "maggi", pieces: 2 }] });
  });
  it("reads Indian digits when checking figures", () => expect(isGrounded({ hi: "१२०० रुपये", show: "₹1,200" }, "", [{ facts: { a: 1200 }, say: { hi: "", show: "" } }])).toBe(true));
});

describe("a plain sale needs no model", () => {
  const read = (q: string) => plainSale(q, PRODUCTS)?.lines.map((l) => `${l.pieces} ${l.item.split(" ")[0]}`).join(", ") ?? null;
  it.each([["दो Maggi बेचा, cash.", "2 Maggi"], ["दो मैगी और एक सर्फ़ बेचा", "2 Maggi, 1 Surf"], ["Do Maggi aur ek Surf becha", "2 Maggi, 1 Surf"], ["3 Parle-G bech diya UPI se", "3 Parle-G"]])("%s", (q, want) => expect(read(q)).toBe(want));
  it.each(["Maggi kitna becha?", "Ramesh ko do Maggi becha udhaar", "Kal do Maggi becha", "do jhadu becha", "Maggi becha", "do case Maggi becha", "do Maggi nahi becha"])("%s is left for the model", (q) => expect(read(q)).toBeNull());
  it("knows how it was paid", () => { expect(plainSale("3 Maggi becha UPI se", PRODUCTS)?.pay).toBe("upi"); expect(plainSale("3 Maggi becha", PRODUCTS)?.pay).toBe("cash"); });
});

describe("an answer in the owner's own language", () => {
  const sales = { kind: "calls", calls: [{ tool: "sales", period: "today" }], enough: false };
  const end = { kind: "answer", hi: "आज की कुल बिक्री 0 रुपये है।", show: "Aaj ki kul bikri 0 hai." };
  const tell = (own: string | null) => ask("total of the day for me", [], shop, { ...scripted(sales, { ...end, own }), similar: async () => [], guide: async () => null } as never, "ta-IN");
  it("is used when it is really in that language", async () => { expect((await tell("இன்று மொத்த விற்பனை 0 ரூபாய்."))?.say.own?.["ta-IN"]).toContain("விற்பனை"); });
  it("is replaced by our own translated sentence when it is missing or in other letters", async () => {
    for (const own of [null, "Aaj kul bikri 0 hai."]) { const r = await tell(own); expect(r?.say.show).not.toBe(end.show); expect(r?.say.own).toBeUndefined(); }
  });
  it("is not taken when it only repeats the question", async () => {
    const q = "இன்று விற்பனை எவ்வளவு?";
    const r = await ask(q, [], shop, { ...scripted(sales, { ...end, own: "இன்று விற்பனை எவ்வளவு" }), similar: async () => [], guide: async () => null } as never, "ta-IN");
    expect(r?.say.own).toBeUndefined();
  });
  it("still knows the commonest questions when no model can be reached", async () => {
    const off = { think: async () => null, similar: async () => [], guide: async () => null } as never;
    for (const [q, l] of [["விற்பனை எவ்வளவு?", "ta-IN"], ["વેચાણ કેટલું?", "gu-IN"], ["आज किती विक्री झाली?", "mr-IN"]] as const) expect((await ask(q, [], shop, off, l))?.trail).toEqual(["sales"]);
    expect((await ask("எனக்கு ஒரு கதை சொல்", [], shop, off, "ta-IN"))?.trail).toEqual([]);
  });
});

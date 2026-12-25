import { beforeEach, describe, expect, it } from "vitest";
import { perform } from "@/lib/agent/act";
import { said } from "@/lib/agent/said";
import { runTool, type Shop } from "@/lib/agent/tools";
import { Call } from "@/lib/agent/types";
import { checkDelivery } from "@/lib/engine/check";
import { parseCount } from "@/lib/engine/count";
import type { Agreed, Bill } from "@/lib/engine/types";
import { politeLine, resultLine } from "@/lib/speech/lines";
import { addDelivery, change, DEMO_BOOK, getBook, makeDelivery, pastRates } from "./book";
import { addDeal, dealText, keptBy, openDeals, settle, settleDeals, termsIn } from "./deals";
import { PRODUCTS, SAMPLE_BILL, SAMPLE_COUNT } from "./sample";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
  change(() => DEMO_BOOK);
});
const NOW = new Date("2026-12-24T05:00:00Z");
const shop = (): Shop => ({ book: getBook(), products: PRODUCTS, feedback: [], model: null, now: NOW, waiting: 0 });
const deal = (d: Partial<Agreed>): Agreed => ({ supplier: "Gupta Agency", productId: "surf", item: "Surf 1kg", rate: null, buy: null, free: null, ordered: null, at: "2026-12-23T10:00:00Z", ...d });
const check = (deals: Agreed[], said = SAMPLE_COUNT, bill: Bill = SAMPLE_BILL) => checkDelivery(parseCount(said), bill, PRODUCTS, pastRates(DEMO_BOOK), { deals });
const kinds = (r: ReturnType<typeof check>) => r.findings.map((f) => [f.kind, f.rupees]);

describe("the bill against the supplier's word", () => {
  it("changes nothing when no word was written down", () => {
    const r = check([]);
    expect(kinds(r)).toEqual([["short", 250], ["rate_up", 90]]);
    expect([r.payable, r.agreed]).toEqual([2946, null]);
  });
  it("finds a rate above the agreed one, and works out the agreed amount", () => {
    const r = check([deal({ rate: 118 })]);
    expect(kinds(r)).toEqual([["short", 250], ["rate_deal", 126]]);
    expect([r.payable, r.agreed]).toEqual([2946, 2820]);
    expect(resultLine(r, PRODUCTS, "busy").show).toBe("Rukiye. Bill mein Surf 20 hai, aapne 18 gine. Gupta Agency ne Surf 118 ka bola tha, bill mein 125 hai.");
    expect(politeLine(r, PRODUCTS)?.show).toBe("Bhaiya, Surf 118 ka tay hua tha, bill mein 125 hai. Surf 2 kam hain. Bill ₹2,820 ka kar dijiye.");
  });
  it("raises no alarm for a rise the owner agreed to", () => expect(kinds(check([deal({ rate: 125 })]))).toEqual([["short", 250]]));
  it("ignores another supplier's word, and a word about another item", () => {
    expect(check([deal({ rate: 118, supplier: "Shree Traders" })]).agreed).toBeNull();
    expect(kinds(check([deal({ rate: 11, productId: "tata-salt", item: "Tata Salt 1kg" })]))).toEqual([["short", 250], ["rate_up", 90]]);
  });
  it("asks for free pieces that were promised and did not come", () => {
    const r = check([deal({ productId: "maggi", item: "Maggi 70g", buy: 10, free: 1 })]);
    expect(r.findings.find((f) => f.kind === "free_deal")).toMatchObject({ rupees: 48, evidence: { promised: 4, missing: 4, buy: 10, free: 1 } });
    // Promised goods are asked for as goods. They are never taken off the bill by the app.
    expect(r.payable).toBe(2946);
  });
  it("counts what came above the bill as the free pieces first", () => {
    const some = check([deal({ productId: "maggi", item: "Maggi 70g", buy: 10, free: 1 })], "Surf 20, Maggi 43, Parle-G 24");
    expect(some.findings.map((f) => [f.kind, f.evidence.missing ?? null])).toEqual([["rate_up", null], ["free_deal", 1]]);
    const all = check([deal({ productId: "maggi", item: "Maggi 70g", buy: 10, free: 1 })], "Surf 20, Maggi 44, Parle-G 24");
    expect(all.findings.map((f) => f.kind)).toEqual(["rate_up"]);
    const more = check([deal({ productId: "maggi", item: "Maggi 70g", buy: 10, free: 1 })], "Surf 20, Maggi 46, Parle-G 24");
    expect(more.findings.find((f) => f.kind === "extra")?.evidence.more).toBe(2);
  });
  it("points out goods sent above the order", () => {
    const r = check([deal({ ordered: 12 })], "Surf 20, Maggi 40, Parle-G 24");
    expect(r.findings.find((f) => f.kind === "over_order")).toMatchObject({ rupees: 1000, evidence: { ordered: 12, more: 8 } });
    expect(politeLine(r, PRODUCTS)?.show).toBe("Bhaiya, Surf 12 hi mangaye the. 8 wapas le jaiye.");
  });
  it("keeps the agreed amount open while a question is open", () => expect(check([deal({ rate: 118 })], "Surf 18, Maggi 40").agreed).toBeNull());
  it("works for loose goods that are on no list, said in Hindi", () => {
    const bill: Bill = { supplier: "SHREE TRADERS", number: "ST-431", date: "2026-12-25", total: 2100, lines: [{ text: "SUGAR M-30 LOOSE", quantity: 50, unit: "kg", rate: 42, amount: 2100 }] };
    const r = check([deal({ supplier: "Shree Traders", productId: null, item: "cheeni", rate: 41, unit: "kg" })], "Cheeni 50 kilo", bill);
    expect(kinds(r)).toEqual([["rate_deal", 50]]);
    expect(r.agreed).toBe(2050);
  });
});

describe("the numbers in a promise", () => {
  const T: [string, number | null, (number | null)[]][] = [
    ["Gupta ne Surf 118 bola", 120, [118, null, null, null]], ["गुप्ता ने सर्फ एक सौ अठारह बोला", 120, [118, null, null, null]], ["Gupta se 20 Surf 118 mein tay hua", 120, [118, null, null, 20]],
    ["Gupta ne Maggi par 10 par 1 free bola", 12, [null, 10, 1, null]], ["Gupta ne Surf 118 bola aur das par ek free", 120, [118, 10, 1, null]],
    ["2 peti Surf 118 mein pakka", 120, [118, null, null, 24]], ["Gupta ne Maggi 40 bola", 12, [null, null, null, 40]], ["Surf 500 gram 60 rupaye bola", 58, [60, null, null, null]], ["Surf ₹118.50 bola", 120, [118.5, null, null, null]],
  ];
  it.each(T)("reads %s", (text, usual, [rate, buy, free, ordered]) => expect(termsIn(text, usual, { packSize: 12 })).toEqual({ rate, buy, free, ordered }));
  it("takes a plus sign as an offer", () => expect(termsIn("Surf 118 bola, 10+1", 120)).toEqual({ rate: 118, buy: 10, free: 1, ordered: null }));
  it("orders loose goods by weight", () => expect(termsIn("50 kilo cheeni 41 mein tay", 42, { loose: true })).toEqual({ rate: 41, buy: null, free: null, ordered: 50 }));
  it("does not guess", () => { expect(termsIn("Gupta ne Maggi free bola", 12)).toBeNull(); expect(termsIn("Gupta ne Surf bola", 120)).toBeNull(); expect(termsIn("2 peti Surf 118 mein", 120)).toBeNull(); });
});

describe("a promise by voice", () => {
  it("understands it on the phone and only proposes it", async () => {
    const call = said("Gupta ne Surf 118 bola", shop());
    expect(call).toMatchObject({ tool: "deal", supplier: "Gupta Agency", item: "Surf 1kg", amount: 118 });
    const f = await runTool(call!, shop());
    expect(f.say.show).toBe("Gupta Agency, Surf 1kg: ₹118. Likh loon?");
    expect(getBook().deals ?? []).toEqual([]);
    const undo = perform(f.action as never)!;
    expect(openDeals(getBook())).toMatchObject([{ rate: 118, productId: "surf" }]);
    undo();
    expect(getBook().deals ?? []).toEqual([]);
  });
  it.each([["गुप्ता ने मैगी पर दस पर एक फ्री बोला", { tool: "deal", supplier: "Gupta Agency", item: "Maggi 70g", query: "10+1", amount: null }], ["Shree Traders ne cheeni 41 rupaye kilo boli", { tool: "deal", supplier: "Shree Traders", item: "cheeni", amount: 41 }], ["Surf 118 mein tay hua", { tool: "deal", supplier: "Gupta Agency", amount: 118 }], ["Gupta ne kya bola tha?", { tool: "deals", supplier: "Gupta Agency" }]])("hears %s", (text, want) => expect(said(text, shop())).toMatchObject(want));
  it.each(["Ramesh ne Surf 118 bola", "do Maggi becha cash", "Surf ka daam 145 kar do", "Munshi kya bola", "Gupta ko 500 de diye"])("does not take “%s” for a promise", (text) => expect(["deal", "deals"]).not.toContain(said(text, shop())?.tool ?? null));
  it("answers what was said, and says so when nothing is written", async () => {
    addDeal(deal({ rate: 118, buy: 10, free: 1 }), new Date("2026-12-23T10:00:00Z"));
    expect((await runTool(Call.parse({ tool: "deals", supplier: "Gupta" }), shop())).say.show).toBe("Gupta Agency ne 2026-12-23 ko bola tha: Surf 1kg, ₹118, 10 par 1 free.");
    expect((await runTool(Call.parse({ tool: "deals", supplier: "Shree Traders" }), shop())).say.show).toContain("nahi likhi hai");
  });
  it("adds a second word to the first, and writes a message to confirm it", () => {
    addDeal(deal({ rate: 118 })); addDeal(deal({ buy: 10, free: 1 }));
    expect(openDeals(getBook())).toMatchObject([{ rate: 118, buy: 10, free: 1 }]);
    expect(dealText(openDeals(getBook())[0])).toBe("Namaste Gupta Agency, aaj baat hui: Surf 1kg, ₹118, 10 par 1 free. Sahi hai to \"haan\" likh dijiye.");
  });
});

describe("after the bill is saved", () => {
  const save = (deals: Agreed[], bill: Bill = SAMPLE_BILL, fixed = {}) => { deals.forEach((d) => addDeal(d)); const r = checkDelivery(parseCount(SAMPLE_COUNT), bill, PRODUCTS, pastRates(getBook()), { deals: openDeals(getBook()) }); addDelivery(makeDelivery(bill, r, null)); settleDeals(bill, r, fixed); return getBook(); };
  it("keeps a broken word on the supplier's record", () => {
    expect(save([deal({ rate: 118 })]).deals).toMatchObject([{ state: "broken", rupees: 126, bill: "GA-1207" }]);
    expect(keptBy(getBook(), "GUPTA AGENCY")).toEqual({ kept: 0, fixed: 0, broken: 1, saved: 0 });
  });
  it("records what the supplier put right", () => {
    const right: Bill = { ...SAMPLE_BILL, lines: SAMPLE_BILL.lines.map((l) => (/surf/i.test(l.text) ? { ...l, rate: 118, amount: null } : l)) };
    const b = save([deal({ rate: 118 })], right, { "Surf 1kg": 126 });
    expect(b.deals).toMatchObject([{ state: "fixed", rupees: 126 }]);
    expect(b.deliveries[0].agreed).toBe(2820);
    expect(keptBy(b, "Gupta Agency").saved).toBe(126);
  });
  it("turns missing free pieces into a claim", () => expect(save([deal({ productId: "maggi", item: "Maggi 70g", buy: 10, free: 1 })]).claims?.[0]).toMatchObject({ kind: "free", item: "Maggi 70g", pieces: 4, note: "10+1", state: "open" }));
  it("leaves a word about goods that have not come yet", () => {
    const book = { ...DEMO_BOOK, deals: [{ ...deal({ productId: "oil", item: "Fortune Oil 1L", rate: 140 }), id: "x", state: "open" as const }] };
    expect(settle(book, SAMPLE_BILL, check([])).deals).toMatchObject([{ state: "open" }]);
  });
});

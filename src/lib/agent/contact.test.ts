import { describe, expect, it } from "vitest";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { DEMO_BOOK, type Book, type Talk } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { begin, blank, cheapest, choose, contactIn, dayIn, KINDS, missions, opening, promises, respond, samples, understand, type Kind, type Mission, type State, type Told } from "./contact";
import { jobIn } from "./jobs";
import type { Shop } from "./tools";

const model = train(sampleSales(), dateAt);
const TODAY = "2026-12-24"; // a Thursday
const shop = (more: Partial<Book> = {}, at = `${TODAY}T08:00:00Z`): Shop => ({ book: { ...DEMO_BOOK, ...more }, feedback: [], products: PRODUCTS, model, now: new Date(at), waiting: 0, orders: [{ id: "o1", at: `${TODAY}T07:00:00Z`, body: { name: "Meena", lines: [{ item: "Maggi 70g", pieces: 2 }] } }] });
const one = (kind: Kind): Mission => missions(shop()).find((m) => m.kind === kind)!;
/** Plays a whole talk with fixed replies. */
function play(m: Mission, replies: string[]) {
  let s: State = begin(m); const lines = [opening(m, "Dukaan").show]; 
  for (const r of replies) { const x = respond(m, s, understand(r, TODAY), "Dukaan"); s = x.state; lines.push(x.say.show); if (x.over) return { over: x.over, s, lines }; }
  return { over: null, s, lines };
}
const talk = (more: Partial<Talk>): Talk => ({ id: "t", at: `${TODAY}T05:00:00Z`, kind: "remind", to: "Ramesh", about: "", result: "yes", by: null, amount: null, words: "", ...more });

describe("who to contact", () => {
  it("finds a reason of every kind in the sample shop", () => expect([...new Set(missions(shop()).map((m) => m.kind))].sort()).toEqual([...KINDS].sort()));
  it("has a different id for each", () => { const ids = missions(shop()).map((m) => m.id); expect(new Set(ids).size).toBe(ids.length); });
  it("never calls a customer who asked not to be called", () => expect(missions(shop({ talks: [talk({ result: "stop" })] })).some((m) => m.to === "Ramesh")).toBe(false));
  it("holds back a second reminder and calls at night", () => {
    expect(missions(shop({ talks: [talk({})] })).find((m) => m.kind === "remind")!.hold).toBeTruthy();
    expect(missions(shop({}, `${TODAY}T16:00:00Z`)).find((m) => m.kind === "remind")!.hold).toBeTruthy();
    expect(one("remind").hold).toBeNull();
  });
});

describe("reading a reply", () => {
  it.each([["kal subah", "2026-12-25"], ["परसों तक", "2026-12-26"], ["aaj shaam ko", TODAY], ["do din mein", "2026-12-26"], ["Somvar ko", "2026-12-28"], ["28 tareekh", "2026-12-28"], ["5 tareekh ko", "2027-01-05"], ["paanch baje", TODAY], ["ek hafte baad", "2026-12-31"], ["दो दिन में", "2026-12-26"], ["guruvar ko", "2026-12-31"], ["Gupta ji", null], ["118 rupaye", null]])("%s", (q, d) => expect(dayIn(q, TODAY)).toBe(d));
  it("takes the day that suits, not the one refused", () => expect(understand("Kal nahi, parso bhej denge", TODAY)).toMatchObject({ by: "2026-12-26", no: false, doubt: false }));
  it("doubts a day said together with a no", () => expect(understand("kal shayad nahi aa payega", TODAY).doubt).toBe(true));
  it("reads a rate but not a day count", () => { expect(understand("ek sau atharah rupaye", TODAY).amount).toBe(118); expect(understand("do din mein", TODAY).amount).toBeNull(); });
  it("knows when it did not understand", () => expect(blank(understand("arre woh toh aisa hai", TODAY))).toBe(true));
});

describe("the talk", () => {
  it("always says it is an AI first", () => { for (const m of missions(shop())) expect(opening(m, "Dukaan").show).toMatch(/AI sahayak/); });
  it("asks who it is before saying anything about money", () => {
    const m = one("remind");
    expect(opening(m, "Dukaan").show).not.toMatch(/₹|udhaar/i);
    expect(play(m, ["Galat number hai"])).toMatchObject({ over: "later" });
    expect(play(m, ["Galat number hai"]).lines.join()).not.toMatch(/₹|udhaar/i);
    expect(play(m, ["Haan boliye", "do din mein de dunga"])).toMatchObject({ over: "yes", s: { by: "2026-12-26" } });
  });
  it("asks for the day when only yes was said", () => expect(play(one("order"), ["Haan ji", "kal subah"])).toMatchObject({ over: "yes", s: { by: "2026-12-25" } }));
  it("repeats an unclear day back before noting it", () => {
    const p = play(one("when"), ["kal shayad nahi aa payega"]);
    expect(p.lines.at(-1)).toMatch(/Yaani/); expect(p.s.by).toBeNull();
    expect(play(one("when"), ["kal shayad nahi aa payega", "haan"])).toMatchObject({ over: "yes", s: { by: "2026-12-25" } });
  });
  it("never accepts a price for the owner", () => { const p = play(one("rate"), [`${one("rate").near} rupaye`]); expect(p.over).toBe("yes"); expect(p.lines.at(-1)).toMatch(/maalik/i); });
  it("repeats back a rate far from the last one", () => expect(play(one("quote"), ["900 rupaye"]).lines.at(-1)).toMatch(/Yaani/));
  it("gives up after two misses and stops when asked", () => { expect(play(one("order"), ["hmm achha", "hmm achha"]).over).toBe("unclear"); expect(play(one("back"), ["Phone mat kariye"]).over).toBe("stop"); });
  it("says it is not a person when asked", () => expect(play(one("order"), ["Aap robot ho kya?"]).lines.at(-1)).toMatch(/insaan nahi/));
  it("finishes for every kind with the sample answers", () => {
    for (const m of missions(shop())) { let s = begin(m), over = null; for (let i = 0; i < 8 && !over; i++) { const x = respond(m, s, understand(samples(m, s)[0], TODAY), "Dukaan"); s = x.state; over = x.over; } expect([m.kind, over]).toEqual([m.kind, "yes"]); }
  });
});

describe("started by voice", () => {
  it.each<[string, Kind | null, string | null]>([
    ["Gupta Agency ko phone karke order do", "order", "Gupta Agency"], ["सब सप्लायर को फोन करके ऑर्डर दो", "order", null], ["Ramesh ko udhaar ke liye phone karo", "remind", "Ramesh"],
    ["Sabse sasta rate pata karo", "quote", null], ["रेट कम करवाओ", "rate", null], ["Kharab maal badalwao", "claim", null], ["Shree Traders se poochho maal kab aayega", "when", "Shree Traders"],
    ["Payment ke liye time maango", "time", null], ["Purane grahak ko phone karo", "back", null], ["Shree Traders ko call lagao", null, "Shree Traders"], ["sabko phone karo", null, null],
  ])("%s", (q, kind, to) => { const w = contactIn(q, shop()); expect(w).toMatchObject({ kind, to }); expect(choose(missions(shop()), w).length).toBeGreaterThan(0); });
  it.each(["Do Maggi becha", "Order taiyar karo", "Shree Traders ko kitna dena hai", "Udhaar yaad dilao", "Surf ka rate kya hai", "Paise ka plan banao", "aaj ki bikri kitni hui"])("%s contacts nobody", (q) => expect(contactIn(q, shop())).toBeNull());
  it("leaves the old jobs alone", () => expect(jobIn("Order taiyar karo")).toBe("restock"));
});

describe("afterwards", () => {
  const quote = (to: string, amount: number): Told => ({ mission: { ...one("quote"), to }, state: { ...begin(one("quote")), amount }, result: "yes", words: "" });
  it("names the lowest rate, and nobody when two are equal", () => { expect(cheapest([quote("A", 12), quote("B", 11)])).toEqual({ to: "B", amount: 11 }); expect(cheapest([quote("A", 12), quote("B", 12)])).toBeNull(); expect(cheapest([quote("A", 12)])).toBeNull(); });
  it("brings back a promise once its day comes", () => {
    const at = "2026-12-22T05:00:00Z";
    const talks = [talk({ id: "a", at, by: TODAY }), talk({ id: "b", at, by: "2026-12-30" }), talk({ id: "c", at, by: TODAY, done: true }), talk({ id: "d", by: TODAY })];
    expect(promises({ ...DEMO_BOOK, talks }, new Date(`${TODAY}T08:00:00Z`)).map((x) => x.id)).toEqual(["a"]);
  });
});

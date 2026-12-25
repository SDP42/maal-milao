import { describe, expect, it } from "vitest";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { DEMO_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { advise } from "@/lib/shop/advice";
import { ask, quickCall } from "./run";
import { figures } from "./said";
import { PLACES } from "./types";
import { spotIn, steerIn, walk } from "./screens";
import { runTool, type Shop } from "./tools";
import { Call } from "./types";

const shop: Shop = { book: DEMO_BOOK, feedback: [], products: PRODUCTS, model: train(sampleSales(), dateAt), now: new Date("2026-12-24T06:00:00Z"), waiting: 0, orders: [] };
const quick = (q: string) => quickCall(q, shop);
const nobody = { think: async () => null };

describe("saying where to go", () => {
  it.each([
    ["Forecast dikhao", "forecast"], ["forecast batao", "forecast"], ["फोरकास्ट दिखाओ", "forecast"], ["आगे का अंदाज़ा सुनाओ", "forecast"], ["show me the forecast", "forecast"],
    ["Dashboard kholo", "dashboard"], ["डैशबोर्ड सुनाओ", "dashboard"], ["tyohaar dikhao", "aage/events"], ["aage ke paise ka hisaab dikhao", "aage/money"], ["claim dikhao", "aage/goods"],
    ["udhaar khata kholo", "aaj/khata"], ["उधार खाता दिखाओ", "aaj/khata"], ["bikri dikhao", "aaj/sales"], ["supplier ka record dikhao", "bahi/supplier"], ["bahi kholo", "bahi/dena"], ["delivery page kholo", "dukaan"], ["expiry dikhao", "aaj/expiry"], ["home kholo", "aaj"], ["kaagaz dikhao", "aage/papers"], ["open the stock page", "aaj/stock"],
  ])("%s", (said, spot) => expect(spotIn(said, shop)).toBe(spot));
  it.each(["Ramesh ka udhaar batao", "Surf ka stock batao", "kal ki bikri batao", "aaj ki bikri kitni hui?", "Gupta Agency ko phone karke order do", "order taiyar karo", "do Maggi becha", "aage", "bill mein 5 kam hai", "5 Maggi kharab nikle claim likho", "namaste bhai kaise ho"])("leaves alone: %s", (said) => expect(spotIn(said, shop)).toBeNull());
});

describe("words that steer", () => {
  it.each([["aage", "next"], ["Munshi, agla", "next"], ["पीछे", "back"], ["phir se bolo", "again"], ["neeche karo", "scroll"], ["band karo", "close"], ["kya bol sakta hoon", "help"], ["Gujarati mein bolo", "lang"], ["तमिल में बात करो", "lang"], ["speak in English", "lang"], ["chup raho", "quiet"], ["bade akshar", "big"]])("%s", (said, to) => expect(steerIn(said)?.do).toBe(to));
  it.each(["supplier ko Tamil mein bolo", "सप्लायर को तमिल में बोलो", "driver ko Gujarati mein batao", "unko Marathi mein bolo"])("leaves the owner's own language alone: %s", (said) => expect(steerIn(said)).toBeNull());
  it.each(["Tamil mein bolo", "bhai, Tamil mein bolo"])("still changes the owner's language: %s", (said) => expect(steerIn(said)).toEqual({ do: "lang", lang: "ta-IN" }));
  it.each(["aage kya hoga", "neeche wali shelf par kitne hain", "Surf 18", "phir se order do", "main dukaan mein hoon", "dukaan band karo"])("is not steering: %s", (said) => expect(steerIn(said)).toBeNull());
});

describe("walks", () => {
  it("has something to say, and something to point at, for every place", async () => {
    for (const p of PLACES) { const stops = await walk(p, shop); expect(stops.length, p).toBeGreaterThan(0); expect(stops.length, p).toBeLessThanOrEqual(5); for (const s of stops) { expect(s.say.hi && s.say.show, p).toBeTruthy(); expect(s.say.show.split(" ").length, `${p}: ${s.say.show}`).toBeLessThan(34); } }
  });
  it("panels read out what they show, not just \"here it is\"", async () => { for (const p of ["aaj/khata", "aaj/sales", "aaj/stock", "aaj/dues", "aaj/profit", "aaj/expiry", "aaj/cash"] as const) expect((await walk(p, shop))[0].say.show, p).not.toBe("Yeh raha."); });
  it("forecast goes over several parts of the Aage page", async () => {
    const stops = await walk("forecast", shop);
    expect(new Set(stops.map((s) => s.look.place)).size).toBeGreaterThanOrEqual(3);
    expect(stops[0].say.show).toMatch(/30 din mein ₹/);
  });
  it("starts from one spoken line, with no internet", async () => expect((await ask("forecast dikhao", [], shop, nobody))?.action?.do).toBe("walk"));
  it("an ordinary forecast question also turns to its page", async () => expect((await ask("Surf kab khatam hoga", [], shop, nobody))?.look?.place).toBe("aage/goods"));
});

describe("entries and sums said aloud", () => {
  it.each<[string, Record<string, unknown>]>([
    ["5000 mein kya mangaun", { tool: "spend_plan", amount: 5000 }], ["पांच हज़ार में क्या मंगाऊं", { tool: "spend_plan", amount: 5000 }],
    ["Maggi ka daam 16 karun toh?", { tool: "raise_check", amount: 16 }], ["Maggi ka daam 16 karo", { tool: "set_price", amount: 16 }],
    ["Surf 10 par 1 free lun?", { tool: "scheme_check" }], ["stock ginwao", { tool: "count_list" }], ["haath mein 3000 rupaye hain", { tool: "cash_in_hand", amount: 3000 }],
    ["galle mein 2400 nikle", { tool: "drawer", amount: 2400 }], ["Shree Traders ko paise de diye", { tool: "paid_supplier", supplier: "Shree Traders" }], ["Ramesh ko udhaar doon?", { tool: "credit_check", customer: "Ramesh" }],
    ["5 Maggi kharab nikle", { tool: "claim", amount: 5 }], ["sab UPI aa gaya", { tool: "upi_arrived" }], ["grahak ne Maggi maanga, nahi thi", { tool: "missed" }], ["do Maggi becha, 100 diye", { tool: "sell", amount: 100 }],
  ])("%s", (said, want) => expect(quick(said)).toMatchObject(want));
  it("reads spoken numbers", () => expect(figures("paanch hazaar mein")).toEqual([5000]));
  it("works out the change", async () => { const f = await runTool(quick("do Maggi becha, 100 diye")!, shop); const total = (f.action as { total: number }).total; expect(f.say.show).toContain(`₹${100 - total} wapas dijiye`); });
  it("asks for more when too little was given", async () => expect((await runTool(quick("do Maggi becha, 10 diye")!, shop)).say.show).toMatch(/aur lijiye/));
  it("compares the drawer with the book and never writes by itself", async () => { const f = await runTool(quick("galle mein 5 nikle")!, shop); expect(f.action?.do).toBe("drawer"); expect(f.say.show).toMatch(/Hone chahiye .*Likh doon\?/); });
  it("does not guess a part payment", async () => expect((await runTool(Call.parse({ tool: "paid_supplier", supplier: "Shree Traders", amount: 7 }), shop)).action).toBeNull());
  it("a budget fills the box on the page", async () => expect((await runTool(quick("5000 mein kya mangaun")!, shop)).look).toMatchObject({ place: "aage/money", fill: { budget: 5000 } }));
  it("goods asked for and not found become advice", () => { const book = { ...DEMO_BOOK, missed: [1, 2, 3].map(() => ({ at: "2026-12-23T06:00:00Z", productId: PRODUCTS[0].id, item: PRODUCTS[0].name })) }; expect(advise({ ...shop, book }).find((a) => a.id === "missed")?.say.show).toMatch(/3 baar/); });
});

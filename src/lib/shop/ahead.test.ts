import { describe, expect, it } from "vitest";
import { jobIn } from "@/lib/agent/jobs";
import { aheadCall } from "@/lib/agent/run";
import { runTool, type Shop } from "@/lib/agent/tools";
import { Call } from "@/lib/agent/types";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { advise } from "./advice";
import { ahead, basket, cashAhead, creditCheck, eventPlans, payFirst, raise, scheme } from "./ahead";
import { away, canClaim, countToday, freshOrder, losses, papersDue, recordPage, shrunk, unconfirmed } from "./care";
import { DEMO_BOOK, type Book, type Sale } from "./book";
import { addDays, buying, categoryOf, EVENTS, isLong, learn } from "./events";
import { PRODUCTS } from "./sample";

const model = train(sampleSales(), dateAt);
const now = new Date("2026-12-24T06:00:00Z");
const shop = (book: Partial<Book> = {}): Shop => ({ book: { ...DEMO_BOOK, ...book }, feedback: [], products: PRODUCTS, model, now, waiting: 0 });
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0);

describe("the calendar", () => {
  it("is well formed", () => {
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of EVENTS) { expect(e.start <= e.end, e.id).toBe(true); expect(e.name_hi, e.id).toMatch(/[\u0900-\u097F]/); expect(e.source, e.id).toMatch(/^https:/); expect(e.uplift, e.id).toBeNull(); }
  });
  it("covers every main faith", () => expect(new Set(EVENTS.flatMap((e) => (e.faith ? [e.faith.toLowerCase()] : []))).size).toBeGreaterThanOrEqual(6));
  it("knows the sample goods", () => expect(PRODUCTS.map(categoryOf)).toEqual(["detergent", "noodles", "biscuits", "salt", "toothpaste", "soap", "oil"]));
});

describe("festival forecast", () => {
  it("adds only on buying days, and nothing when the owner plans nothing extra", () => {
    const a = ahead(shop(), 30);
    for (const x of a) x.daily.forEach((n, i) => expect(n).toBeGreaterThanOrEqual(x.plain[i] - 1e-9));
    expect(a.some((x) => sum(x.daily) > sum(x.plain))).toBe(true);
    // With real sales on record the past can still lift it, so the check uses a shop with none.
    for (const x of ahead(shop({ plan: { extra: 0 }, sales: [] }), 30)) expect(sum(x.daily)).toBeCloseTo(sum(x.plain));
  });
  it("learns a real rise from the shop's own past", () => {
    const e = EVENTS.find((x) => !isLong(x) && x.up.includes("oil") && buying(x).from >= "2026-10-20" && buying(x).to < "2026-12-20" && buying(x).from < buying(x).to)!;
    const w = buying(e);
    const oil = PRODUCTS.find((p) => p.id === "oil")!;
    const sales: Sale[] = [];
    for (let d = "2026-09-15"; d < "2026-12-24"; d = addDays(d, 1)) sales.push({ id: d, at: `${d}T08:00:00.000Z`, pay: "cash", customer: null, lines: [{ productId: "oil", item: oil.name, price: 158, pieces: d >= w.from && d <= w.to ? 30 : 10 }] });
    const up = learn({ ...DEMO_BOOK, sales }, oil, {}, now);
    const flat = learn({ ...DEMO_BOOK, sales: sales.map((s) => ({ ...s, lines: [{ ...s.lines[0], pieces: 10 }] })) }, oil, {}, now);
    expect(up.events).toContain(e.name);
    expect(up.factor).toBeGreaterThan(flat.factor);
    expect(flat.factor).toBeLessThan(1.25);
  });
  it("orders whole boxes that cover the need", () => { for (const p of eventPlans(shop(), 45)) for (const i of p.items) { expect(i.order % PRODUCTS.find((x) => x.id === i.productId)!.packSize!).toBe(0); if (i.order) expect(i.have + i.order).toBeGreaterThanOrEqual(i.need); } });
  it("respects the owner's region and customers", () => {
    const only = eventPlans(shop({ plan: { region: "Punjab", faiths: ["Sikh"] } }), 60);
    for (const { event } of only) { expect(event.regions.includes("all") || event.regions.includes("Punjab")).toBe(true); if (event.faith) expect(event.faith).toBe("Sikh"); }
  });
});

describe("money", () => {
  it("never spends more than the budget, and more money never earns less", () => {
    let last = -1;
    for (const b of [0, 500, 1500, 3000, 6000, 20000]) { const r = basket(shop(), b); expect(r.spent).toBeLessThanOrEqual(b); expect(r.earns).toBeGreaterThanOrEqual(last - 6); last = r.earns; for (const x of r.buys) expect(x.pieces % PRODUCTS.find((p) => p.id === x.productId)!.packSize!).toBe(0); }
  });
  it("finds the same best mix as trying every one", () => {
    const small = shop(); const all = ahead(small, 10).filter((a) => a.cost !== null && a.price! > a.cost!);
    const need = all.map((a) => Math.max(0, sum(a.daily) - a.have));
    let best = 0;
    const go = (i: number, money: number, got: number) => { best = Math.max(best, got); if (i === all.length) return; for (let k = 0; k <= Math.ceil(need[i] / all[i].box); k++) { const cost = k * all[i].box * all[i].cost!; if (cost > money) break; go(i + 1, money - cost, got + Math.min(need[i], k * all[i].box) * (all[i].price! - all[i].cost!)); } };
    go(0, 4000, 0);
    expect(Math.abs(basket(small, 4000).earns - best)).toBeLessThanOrEqual(Math.max(4, best * 0.01));
  });
  it("adds up day by day and pays a bill on its date", () => {
    expect(cashAhead(shop({ plan: {} }))).toBeNull();
    const c = cashAhead(shop({ plan: { cash: 500, spend: 300 } }))!;
    let left = 500; for (const d of c.days) { left += d.in - d.out; expect(d.left).toBe(Math.round(left)); }
    expect(c.days.find((d) => d.pays.includes("Shree Traders"))?.day).toBe("2026-12-26");
    expect(cashAhead(shop({ plan: { cash: 0, spend: 5000 } }))!.short).not.toBeNull();
  });
  it("says which bill the money covers", () => { expect(payFirst(shop({ plan: { cash: 1200 } }))[0]).toMatchObject({ supplier: "Shree Traders", amount: 1200, can: true }); expect(payFirst(shop({ plan: { cash: 1199 } }))[0].can).toBe(false); });
  it("knows what a scheme is worth", () => {
    expect(scheme(shop(), "maggi", 10, 1, 11, 1)).toMatchObject({ paid: 10, total: 11, each: 10, saves: 11, percent: 9 });
    expect(scheme(shop(), "maggi", 10, 1, 11, 500)!.verdict).toBe("less");
    expect(scheme(shop(), "maggi", 0, 1, 11)).toBeNull();
  });
  it("shows how much a dearer price can lose", () => { expect(raise(14, 12, 16)).toEqual({ margin: 2, after: 4, canLose: 50 }); expect(raise(14, 12, 14)).toBeNull(); });
});

describe("care", () => {
  it("offers a claim to whoever brought it", () => {
    const c = canClaim(shop())[0];
    expect(c).toMatchObject({ productId: "parle", supplier: "Gupta Agency", kind: "expiry" });
    expect(canClaim(shop({ claims: [{ ...c, id: "1", at: now.toISOString(), state: "got" }] }))).toEqual([]);
  });
  it("asks about UPI until the owner says it came", () => {
    const sale: Sale = { id: "u1", at: "2026-12-24T05:00:00.000Z", pay: "upi", customer: null, lines: [{ productId: "maggi", item: "Maggi 70g", pieces: 2, price: 14 }] };
    expect(unconfirmed(shop({ sales: [sale] }))).toHaveLength(1);
    expect(unconfirmed(shop({ sales: [sale], upiOk: ["u1"] }))).toHaveLength(0);
  });
  it("adds up missing goods and picks five to count", () => {
    const gaps = [{ at: "2026-12-20T05:00:00Z", productId: "surf", expected: 10, counted: 7 }, { at: "2026-12-21T05:00:00Z", productId: "surf", expected: 7, counted: 8 }];
    expect(losses(shop({ gaps }))).toMatchObject([{ item: "Surf 1kg", missing: 2, rupees: 240 }]);
    expect(countToday(shop()).length).toBeLessThanOrEqual(5);
  });
  it("notices a regular who stopped coming", () => expect(away(shop())).toMatchObject([{ customer: "Imran", every: 4, days: 14 }]));
  it("catches a smaller packet at the same price", () => expect(shrunk(shop({ packs: [{ at: "a", productId: "parle", grams: 100, mrp: 10 }, { at: "b", productId: "parle", grams: 83, mrp: 10 }] }))[0].dearer).toBe(20.5));
  it("orders fewer when throwing away costs more", () => {
    const sold = [18, 22, 17, 25, 19, 21, 16];
    const waste = freshOrder(sold, 28, 30, 0)!; const back = freshOrder(sold, 28, 30, 27)!;
    expect(waste.order).toBeLessThan(back.order); expect(freshOrder([1, 2], 28, 30)).toBeNull(); expect(freshOrder(sold, 30, 28)).toBeNull();
  });
  it("sorts papers by date and keeps a plain record", () => { expect(papersDue(shop({ papers: [{ id: "1", name: "FSSAI", until: "2027-01-03" }] }))[0].days).toBe(10); const r = recordPage(shop()); expect(r.daysWritten).toBeLessThanOrEqual(r.days); });
  it("flags credit by a rule anyone can check", () => expect(creditCheck(shop()).find((c) => c.customer === "Ramesh")).toMatchObject({ days: 12, paid: 29, flag: "watch" }));
});

describe("advice", () => {
  it("is ranked, has no repeats and keeps its figures the same in both scripts", () => {
    const list = advise(shop({ plan: { cash: 200, spend: 900 } }));
    expect(list.length).toBeGreaterThan(4);
    expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
    for (let i = 1; i < list.length; i++) expect(list[i - 1].urgent).toBeGreaterThanOrEqual(list[i].urgent);
    for (const a of list) expect(a.say.hi + a.say.show).not.toMatch(/undefined|NaN|null/);
  });
  it("works for a shop with nothing in it", () => { const empty: Shop = { book: { deliveries: [], payments: [], finished: [] }, feedback: [], products: [], model: null, now, waiting: 0 }; expect(advise(empty)).toEqual([]); expect(basket(empty, 1000).buys).toEqual([]); });
  it.each(["events", "advice", "money_ahead", "slow_stock", "claims"] as const)("%s answers aloud", async (tool) => { const f = await runTool(Call.parse({ tool }), shop({ plan: { cash: 1000, spend: 300 } })); expect(f.say.hi).toMatch(/[\u0900-\u097F]/); expect(f.say.show + f.say.hi).not.toMatch(/undefined|NaN/); });
});

describe("asked aloud, with no internet", () => {
  it.each([["Agla tyohaar kab hai?", "events"], ["अगला त्योहार कौन सा है", "events"], ["paise kam padenge kya", "money_ahead"], ["kise pehle paisa doon", "money_ahead"], ["kaunsa maal nahi bik raha", "slow_stock"], ["claim kitne baaki hain", "claims"], ["koi salah do", "advice"]])("%s", (q, tool) => expect(aheadCall(q)?.tool).toBe(tool));
  it.each(["Ramesh ka khata batao", "aaj ki bikri kitni hui", "do Maggi becha", "Surf ka rate kya hai"])("%s is left alone", (q) => expect(aheadCall(q)).toBeNull());
  it.each([["Tyohaar ki taiyari karo", "festival_prep"], ["त्योहार की तैयारी करो", "festival_prep"], ["Paise ka plan banao", "money_plan"], ["नुकसान रोको", "stop_leaks"]])("%s starts a job", (q, job) => expect(jobIn(q)).toBe(job));
});

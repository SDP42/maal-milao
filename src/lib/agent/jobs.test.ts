import { describe, expect, it } from "vitest";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { clearPrice, custom, isMany, isStop, jobIn, JOBS, lateAccounts, orderBySupplier, runJob, type Io, type StepState } from "./jobs";
import { ask } from "./run";
import type { Shop } from "./tools";
import { Call, JOB_IDS } from "./types";

const shop: Shop = { book: SAMPLE_BOOK, feedback: [], products: PRODUCTS, model: train(sampleSales(), dateAt), now: new Date("2026-12-24T12:00:00Z"), waiting: 0 };
const fake = (over: Partial<Io> = {}) => {
  const log: string[] = [];
  const io: Io = { shop: () => shop, mark: (i, s: StepState) => log.push(`${i}:${s}`), speak: async (l) => { log.push(l.show); }, confirm: async () => true, write: (a) => { log.push(`write ${a.do}`); return true; }, stopped: () => false, ...over };
  return { log, io };
};

describe("automations", () => {
  it.each(JOB_IDS)("%s says every step and finishes", async (id) => {
    const { log, io } = fake();
    const job = JOBS[id]("Shree Traders");
    const run = await runJob(job, io);
    expect(run.state).toBe("done");
    expect(run.lines.map((l) => l.state)).toEqual(job.steps.map(() => "done"));
    for (let i = 0; i < job.steps.length; i++) expect(log.indexOf(`${i}:now`)).toBeLessThan(log.indexOf(`${i}:done`));
    // One sentence to start, one for each step, one at the end.
    expect(log.filter((x) => !/^\d+:|^write/.test(x))).toHaveLength(job.steps.length + 2);
  });
  it("writes nothing without a yes", async () => {
    const { log, io } = fake({ confirm: async () => false });
    const run = await runJob(JOBS.clear_old(null), io);
    expect(log.some((x) => x.startsWith("write"))).toBe(false);
    expect(run.lines.at(-1)!.state).toBe("left");
  });
  it("says a write failed instead of ticking it", async () => expect((await runJob(JOBS.clear_old(null), fake({ write: () => false }).io)).lines.at(-1)!.state).toBe("failed"));
  it("stops between steps", async () => {
    let n = 0;
    const run = await runJob(JOBS.close_day(null), fake({ stopped: () => n > 1, mark: (_, s) => { if (s === "done") n++; } }).io);
    expect(run.state).toBe("stopped");
    expect(run.lines).toHaveLength(2);
  });
  it("goes on after a step breaks, and records it", async () => {
    const job = JOBS.reminders(null);
    job.steps[1] = { name: "x", run: () => { throw new Error(); } };
    expect((await runJob(job, fake().io)).lines.map((l) => l.state)).toEqual(["done", "failed", "done"]);
  });
  it("never prices goods below what the shop paid", () => { const c = clearPrice(shop)!; expect(c.productId).toBe("parle"); expect(c.price).toBeGreaterThanOrEqual(c.cost); expect(c.price).toBeLessThan(c.was); });
  it("orders each item from the supplier who last brought it", () => {
    const all = orderBySupplier(shop);
    expect(all.find((g) => g.lines.some((l) => l.productId === "colgate"))?.supplier).toBe("Shree Traders");
    for (const g of all) if (g.about !== null) expect(g.about).toBe(g.lines.reduce((n, l) => n + l.rate! * l.pieces, 0));
  });
  it("reminds only for credit older than a week", () => expect(lateAccounts(shop).map((a) => a.customer)).toEqual(["Ramesh"]));
});

describe("starting and stopping", () => {
  it.each([["Munshi, dukaan band karo", "close_day"], ["दुकान बंद करो", "close_day"], ["order taiyar karo", "restock"], ["ऑर्डर तैयार करो", "restock"], ["udhaar yaad dilao", "reminders"], ["purana maal bachao", "clear_old"], ["subah ka kaam shuru karo", "open_day"], ["order kaise banaye", null], ["aaj kitni bikri hui", null], ["Raju ka order kya hai", null]])("%s", (text, id) => expect(jobIn(text)).toBe(id));
  it("hears stop, but not inside other talk", () => { for (const w of ["ruko", "Munshi, ruko", "रुको", "bas karo", "stop."]) expect(isStop(w)).toBe(true); expect(isStop("bus stop kahan hai")).toBe(false); expect(isStop("bas do Maggi dena")).toBe(false); });
  it("starts a job with no internet", async () => expect((await ask("dukaan band karo", [], shop, { think: async () => null }))?.action).toEqual({ do: "run", job: "close_day", supplier: null }));
  it("chains several things and asks before each write", async () => {
    const calls = [Call.parse({ tool: "finished", item: "maggi" }), Call.parse({ tool: "khata", customer: "Ramesh" })];
    expect(isMany(calls)).toBe(true);
    let asked = 0;
    const run = await runJob(custom(calls), fake({ confirm: async () => { asked++; return true; } }).io);
    expect(asked).toBe(1);
    expect(run.lines.map((l) => l.state)).toEqual(["done", "done"]);
  });
});

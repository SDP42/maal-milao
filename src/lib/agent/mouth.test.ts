import { expect, it } from "vitest";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { JOBS, runJob } from "./jobs";
import { Mouth } from "./mouth";

const line = (hi: string) => ({ hi, show: hi });
it("holds a step until the outside voice asks for the next one", async () => {
  const m = new Mouth();
  let on = false;
  const step = m.say(line("एक"), true).then(() => { on = true; });
  expect(await m.take()).toBe("एक");
  expect(on).toBe(false);
  m.next();
  await step;
  expect(on).toBe(true);
});
it("waits for a line that is still being worked out", async () => { const m = new Mouth(); setTimeout(() => void m.say(line("दो"), false), 20); expect(await m.take()).toBe("दो"); });
it("gives up quietly when nothing comes", async () => expect(await new Mouth().take(10)).toBe(""));
it("never says the stock is enough when there is no forecast", async () => {
  const heard: string[] = [];
  const run = await runJob(JOBS.restock(null), { shop: () => ({ book: SAMPLE_BOOK, feedback: [], products: PRODUCTS, model: null, now: new Date("2026-12-24T12:00:00Z"), waiting: 0 }), mark: () => {}, speak: async (l) => { heard.push(l.show); }, confirm: async () => false, write: () => false, stopped: () => false });
  expect(heard.join()).not.toMatch(/kaafi/);
  expect(run.lines.map((l) => l.state).slice(2)).toEqual(["failed", "failed"]);
});
it("carries a whole job, one sentence at a time", async () => {
  const m = new Mouth();
  const job = JOBS.reminders(null);
  let over = false;
  void runJob(job, { shop: () => ({ book: SAMPLE_BOOK, feedback: [], products: PRODUCTS, model: null, now: new Date("2026-12-24T12:00:00Z"), waiting: 0 }), mark: () => {}, speak: async (l) => { await m.say(l, true); }, confirm: async () => true, write: () => true, stopped: () => false }).then(() => { over = true; });
  const heard: string[] = [];
  for (let i = 0; i < job.steps.length + 2; i++) { heard.push(await m.take(50)); expect(over).toBe(false); m.next(); await new Promise((r) => setTimeout(r)); }
  expect(over).toBe(true);
  expect(heard.every(Boolean)).toBe(true);
  expect(new Set(heard).size).toBe(heard.length);
});

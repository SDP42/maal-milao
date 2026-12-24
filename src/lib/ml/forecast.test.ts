import { describe, expect, it } from "vitest";
import { daysLeft, orderSize, train } from "./forecast";
import { dateAt, DAYS, sampleSales } from "./sampleSales";

const series = sampleSales();
const t = train(series, dateAt);

describe("demand forecast", () => {
  it("prints its scores", () => {
    const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
    console.log("winner", t.winner, "covered", pct(t.covered), JSON.stringify(Object.fromEntries(Object.entries(t.test).map(([k, v]) => [k, { val: pct(t.validation[k as keyof typeof t.test].weekWape), week: pct(v.weekWape), day: pct(v.wape) }]))));
    expect(t.trainedDays).toBe(DAYS);
  });
  it("holds up on 20 simulated shops it was not tuned on", () => {
    const shops = Array.from({ length: 20 }, (_, k) => train(sampleSales(5000 + k * 97), dateAt));
    const avg = (f: (x: (typeof shops)[number]) => number) => shops.reduce((n, s) => n + f(s), 0) / shops.length;
    const chosen = avg((s) => s.test[s.winner].weekWape);
    const simple = avg((s) => s.test.last_week.weekWape);
    const wins: Record<string, number> = {};
    shops.forEach((s) => (wins[s.winner] = (wins[s.winner] ?? 0) + 1));
    console.log("20 shops", JSON.stringify({ wins, chosen, simple, weekday: avg((s) => s.test.weekday_mean.weekWape), ridge: avg((s) => s.test.ridge.weekWape), neural: avg((s) => s.test.neural.weekWape), day: avg((s) => s.test[s.winner].wape), covered: avg((s) => s.covered), worst: Math.max(...shops.map((s) => s.test[s.winner].weekWape)) }));
    expect(chosen).toBeLessThan(simple);
  }, 60_000);
  it("never looks ahead: changing the last three weeks does not change the validation scores", () => {
    const changed = Object.fromEntries(Object.entries(series).map(([k, v]) => [k, v.map((n, i) => (i >= DAYS - 21 ? n * 5 : n))]));
    expect(train(changed, dateAt).validation).toEqual(t.validation);
  });
  it("gives the same answer every time", () => expect(train(series, dateAt).forecast("maggi")).toEqual(t.forecast("maggi")));
  it("does not guess for an item it has no sales for", () => expect(t.forecast("unknown")).toBeNull());
  it("works out days left and whole boxes", () => {
    expect(daysLeft(10, [4, 4, 4])).toBe(2);
    expect(daysLeft(0, [4])).toBe(0);
    expect(daysLeft(100, [4, 4])).toBeNull();
    expect(orderSize(31, 170, 48)).toBe(144);
    expect(orderSize(50, 20, 12)).toBe(0);
  });
});

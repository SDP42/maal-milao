/** 140 days of made-up daily sales, up to 23 December 2026. Labelled "sample" wherever it is used. */
export const LAST_DAY = "2026-12-23";
export const DAYS = 140;
const SHAPE: Record<string, { base: number; weekend: number; salary: number; trend: number; cold: number }> = {
  surf: { base: 5, weekend: 1.45, salary: 1.5, trend: 0.0005, cold: 0 },
  maggi: { base: 21, weekend: 1.3, salary: 1.1, trend: 0.0016, cold: 0.32 },
  parle: { base: 17, weekend: 0.9, salary: 1.0, trend: 0, cold: 0.22 },
  "tata-salt": { base: 4, weekend: 1.05, salary: 1.5, trend: 0, cold: 0 },
  colgate: { base: 3.2, weekend: 1.1, salary: 1.6, trend: 0, cold: 0 },
  lifebuoy: { base: 6, weekend: 1.2, salary: 1.35, trend: -0.0012, cold: -0.12 },
  oil: { base: 4.5, weekend: 1.3, salary: 1.7, trend: 0.0008, cold: 0.05 },
};

export const dateAt = (i: number, days = DAYS) => new Date(Date.parse(`${LAST_DAY}T00:00:00Z`) - (days - 1 - i) * 86_400_000);

/** Poisson counts around a weekday, salary-week and winter pattern, with busy spells that last a few days. */
export function sampleSales(seed = 20261224): Record<string, number[]> {
  let s = seed;
  const rand = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const poisson = (mean: number) => { const stop = Math.exp(-mean); let k = 0; let p = rand(); while (p > stop) { k++; p *= rand(); } return k; };
  return Object.fromEntries(Object.entries(SHAPE).map(([id, g]) => {
    let spell = 0;
    return [id, Array.from({ length: DAYS }, (_, i) => {
      const d = dateAt(i);
      spell = spell * 0.75 + (rand() - 0.5) * 0.26;
      const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6 ? g.weekend : 1;
      const salary = d.getUTCDate() <= 7 ? g.salary : 1;
      const winter = 1 + g.cold * Math.min(1, Math.max(0, (i - 80) / 40));
      return poisson(g.base * weekend * salary * winter * (1 + g.trend * i) * Math.exp(spell));
    })];
  }));
}

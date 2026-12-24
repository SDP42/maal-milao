/**
 * Daily demand forecasts, trained on the phone.
 * Four models compete on three earlier fortnights. The winner is scored once on later weeks it never saw.
 */
export type Series = Record<string, number[]>;
export type ModelName = "last_week" | "weekday_mean" | "ridge" | "neural";
export const MODEL_NAMES: Record<ModelName, string> = { last_week: "Pichhle hafte jaisa", weekday_mean: "Usi din ka ausat", ridge: "Ridge regression", neural: "Neural network" };

const WARM = 28;
export const HORIZON = 7;
type Predict = (id: string, past: number[], day: number) => number;

const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length);

/** Uses only days before `day`. Sizes are divided by the item's own average, so all items share one model. */
function features(past: number[], day: number, date: (i: number) => Date): { x: number[]; size: number } {
  const size = Math.max(0.5, mean(past.slice(-28)));
  const d = date(day);
  const back = (n: number) => past[past.length - n] / size;
  const sameDay = (back(7) + back(14) + back(21) + back(28)) / 4;
  const x = [1, back(1), back(7), sameDay, mean(past.slice(-7)) / size, d.getUTCDate() <= 7 ? 1 : 0, new Date(d.getTime() - 7 * 86_400_000).getUTCDate() <= 7 ? 1 : 0];
  for (let k = 1; k < 7; k++) x.push(d.getUTCDay() === k ? 1 : 0);
  return { x, size };
}

function rows(series: Series, until: number, date: (i: number) => Date) {
  const X: number[][] = [];
  const y: number[] = [];
  for (const id of Object.keys(series)) for (let t = WARM; t < until; t++) {
    const f = features(series[id].slice(0, t), t, date);
    X.push(f.x);
    y.push(series[id][t] / f.size);
  }
  return { X, y };
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const m = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = m[r][c] / m[c][c]; for (let j = c; j <= n; j++) m[r][j] -= k * m[c][j]; }
  }
  return m.map((r, i) => r[n] / r[i]);
}

function trainRidge(series: Series, until: number, date: (i: number) => Date, lambda = 4): Predict {
  const { X, y } = rows(series, until, date);
  const n = X[0].length;
  const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => X.reduce((s, x) => s + x[i] * x[j], 0) + (i === j && i ? lambda : 0)));
  const w = solve(A, Array.from({ length: n }, (_, i) => X.reduce((s, x, k) => s + x[i] * y[k], 0)));
  return (_, past, day) => { const f = features(past, day, date); return Math.max(0, f.x.reduce((s, v, i) => s + v * w[i], 0) * f.size); };
}

/** One hidden layer of ten tanh units, trained with Adam and weight decay. Seeded, so it repeats exactly. */
function trainNeural(series: Series, until: number, date: (i: number) => Date, epochs = 60): Predict {
  const { X, y } = rows(series, until, date);
  const n = X[0].length;
  const H = 10;
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const size = H * n + H + 1;
  const w = Float64Array.from({ length: size }, () => (rand() - 0.5) * 0.4);
  w[size - 1] = mean(y);
  const m1 = new Float64Array(size);
  const m2 = new Float64Array(size);
  const g = new Float64Array(size);
  const h = new Float64Array(H);
  const forward = (x: number[]) => {
    let out = w[size - 1];
    for (let j = 0; j < H; j++) { let a = 0; for (let i = 0; i < n; i++) a += w[j * n + i] * x[i]; h[j] = Math.tanh(a); out += w[H * n + j] * h[j]; }
    return out;
  };
  const order = X.map((_, i) => i);
  let step = 0;
  for (let e = 0; e < epochs; e++) {
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (let from = 0; from < order.length; from += 32) {
      g.fill(0);
      const batch = order.slice(from, from + 32);
      for (const k of batch) {
        const error = (forward(X[k]) - y[k]) / batch.length;
        g[size - 1] += error;
        for (let j = 0; j < H; j++) { g[H * n + j] += error * h[j]; const back = error * w[H * n + j] * (1 - h[j] * h[j]); for (let i = 0; i < n; i++) g[j * n + i] += back * X[k][i]; }
      }
      step++;
      for (let i = 0; i < size; i++) {
        const grad = g[i] + (i < size - 1 ? 0.003 * w[i] : 0);
        m1[i] = 0.9 * m1[i] + 0.1 * grad;
        m2[i] = 0.999 * m2[i] + 0.001 * grad * grad;
        w[i] -= (0.006 * (m1[i] / (1 - 0.9 ** step))) / (Math.sqrt(m2[i] / (1 - 0.999 ** step)) + 1e-8);
      }
    }
  }
  return (_, past, day) => { const f = features(past, day, date); return Math.max(0, forward(f.x) * f.size); };
}

const lastWeek: Predict = (_, past) => past[past.length - 7];
const weekdayMean: Predict = (_, past) => mean([7, 14, 21, 28].map((k) => past[past.length - k]));

/** Rolls forward a day at a time, feeding its own guesses back in, as it must in real use. */
function ahead(predict: Predict, id: string, past: number[], from: number, days: number): number[] {
  const known = [...past];
  const out: number[] = [];
  for (let k = 0; k < days; k++) { const v = predict(id, known, from + k); out.push(v); known.push(v); }
  return out;
}

export interface Score { wape: number; weekWape: number }
function score(predict: Predict, series: Series, starts: number[]): Score & { ratios: number[] } {
  let miss = 0, all = 0, weekMiss = 0;
  const ratios: number[] = [];
  for (const id of Object.keys(series)) for (const from of starts) {
    const guess = ahead(predict, id, series[id].slice(0, from), from, HORIZON);
    const real = series[id].slice(from, from + HORIZON);
    real.forEach((r, i) => { miss += Math.abs(r - guess[i]); all += r; });
    const [g, r] = [guess.reduce((a, b) => a + b, 0), real.reduce((a, b) => a + b, 0)];
    weekMiss += Math.abs(g - r);
    ratios.push((r - g) / Math.sqrt(Math.max(1, g)));
  }
  return { wape: miss / all, weekWape: weekMiss / all, ratios };
}

export interface Trained {
  winner: ModelName;
  /** Error on validation weeks, used to choose. */
  validation: Record<ModelName, Score>;
  /** Error on the final weeks, looked at once. */
  test: Record<ModelName, Score>;
  /** Share of test weeks where real sales stayed under the upper guess. */
  covered: number;
  trainedDays: number;
  forecast: (id: string, days?: number) => { daily: number[]; total: number; upper: number } | null;
}

/** What the screens need. A new shop has only an average until it has enough history to train on. */
export type Forecaster = Pick<Trained, "forecast"> & Partial<Omit<Trained, "forecast">> & { averageOf?: number };

/** Three separate fortnights choose the model, so one odd week cannot decide it. */
const FOLDS = 3;
const FOLD = 14;
const TEST = 21;
export function train(series: Series, date: (i: number) => Date): Trained {
  const length = Object.values(series)[0].length;
  const testFrom = length - TEST;
  const starts = (from: number, days: number) => Array.from({ length: days - HORIZON + 1 }, (_, i) => from + i);
  const fit = (until: number): Record<ModelName, Predict> => ({ last_week: lastWeek, weekday_mean: weekdayMean, ridge: trainRidge(series, until, date), neural: trainNeural(series, until, date) });
  const names = Object.keys(MODEL_NAMES) as ModelName[];
  const folds = Array.from({ length: FOLDS }, (_, k) => { const from = testFrom - (FOLDS - k) * FOLD; const models = fit(from); return Object.fromEntries(names.map((n) => [n, score(models[n], series, starts(from, FOLD))])) as Record<ModelName, ReturnType<typeof score>>; });
  const val = Object.fromEntries(names.map((n) => [n, { wape: mean(folds.map((f) => f[n].wape)), weekWape: mean(folds.map((f) => f[n].weekWape)), ratios: folds.flatMap((f) => f[n].ratios) }])) as Record<ModelName, ReturnType<typeof score>>;
  const winner = names.reduce((a, b) => (val[b].weekWape < val[a].weekWape ? b : a));
  // 90th percentile of the winner's own misses gives the safety stock.
  const misses = [...val[winner].ratios].sort((a, b) => a - b);
  const cushion = Math.max(0, misses[Math.floor(misses.length * 0.9)]);
  const onTest = fit(testFrom);
  const test = Object.fromEntries(names.map((n) => [n, score(onTest[n], series, starts(testFrom, TEST))])) as Record<ModelName, ReturnType<typeof score>>;
  const covered = test[winner].ratios.filter((r) => r <= cushion).length / test[winner].ratios.length;
  const final = fit(length)[winner];
  const plain = (s: Record<ModelName, ReturnType<typeof score>>) => Object.fromEntries(names.map((n) => [n, { wape: s[n].wape, weekWape: s[n].weekWape }])) as Record<ModelName, Score>;
  return {
    winner, validation: plain(val), test: plain(test), covered, trainedDays: length,
    forecast: (id, days = HORIZON) => {
      if (!series[id]) return null;
      const daily = ahead(final, id, series[id], length, days);
      const total = daily.reduce((a, b) => a + b, 0);
      return { daily, total, upper: total + cushion * Math.sqrt(Math.max(1, total)) };
    },
  };
}

/** Days until the shelf is empty, or null when it lasts past two weeks. */
export function daysLeft(pieces: number, daily: number[]): number | null {
  let left = pieces;
  for (let i = 0; i < daily.length; i++) { left -= daily[i]; if (left <= 0) return i; }
  return null;
}
/** Enough for a week with a cushion, rounded up to whole boxes when the box size is known. */
export function orderSize(pieces: number, upper: number, box?: number): number {
  const need = Math.ceil(upper - pieces);
  if (need <= 0) return 0;
  return box ? Math.ceil(need / box) * box : need;
}

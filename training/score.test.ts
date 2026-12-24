// Scores what the app would do with each heard line: right item with the right number, using the app's own rules.
// EARS=heard.json npx vitest run --config training/vitest.config.mts
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseCount } from "../src/lib/engine/count";
import { matchProduct } from "../src/lib/engine/match";
import type { Product } from "../src/lib/engine/types";

type Row = { kind: string; text: string; got: string; want: [string, number][]; voice: string; sure: number; low: number };
const list = (name: string) => readFileSync("training/sentences.py", "utf8").match(new RegExp(`^${name} = "([^"]+)"`, "m"))![1].split("|");
const names = [...list("SEEN"), ...list("NEW"), ...(process.env.FRESH ? list("FRESH") : [])];
const products = names.map((n) => ({ id: n, name: n, aliases: [], price: 1, packSize: 1, color: "", shape: "box" }) as unknown as Product);
const plain = (s: string) => s.normalize("NFC").replace(/़/g, "").replace(/ँ/g, "ं").replace(/[^\p{L}\p{M}\p{N} ]/gu, " ").split(/\s+/).filter(Boolean).join(" ");
const pairsIn = (s: string) => parseCount(s).map((l) => [matchProduct(l.spoken, products).product?.id ?? null, l.quantity] as const);

it("scores", () => {
  const all = JSON.parse(readFileSync(process.env.EARS!, "utf8")) as Record<string, Row[]>;
  const [SURE, LOW] = (process.env.CUT ?? "0.9,0.5").split(",").map(Number);
  for (const [set, rows] of Object.entries(all)) {
    let want = 0, right = 0, lines = 0, whole = 0, kept = 0, keptRight = 0;
    const bad: string[] = [];
    const marks: { sure: number; low: number; ok: boolean }[] = [];
    for (const r of rows.filter((x) => x.kind !== "read")) {
      const goods = r.kind === "count" || r.kind === "sale";
      // What the app would read from a perfect transcript is the fair target.
      const target = goods ? pairsIn(r.text) : [];
      const got = goods ? pairsIn(r.got) : [];
      const hits = target.filter(([p, q]) => got.some((g) => g[0] === p && g[1] === q)).length;
      const ok = goods ? hits === target.length && got.length === target.length : plain(r.got) === plain(r.text);
      if (goods) { want += target.length; right += hits; }
      lines++; if (ok) whole++; marks.push({ sure: r.sure, low: r.low, ok });
      if (r.sure >= SURE && r.low >= LOW) { kept++; if (ok) keptRight++; else bad.push(`${r.text} => ${r.got} (${r.sure.toFixed(2)} ${r.low.toFixed(2)})`); }
    }
    if (lines) console.log(`${set}: item+number ${right}/${want} = ${(100 * right / want).toFixed(1)}% | whole line ${whole}/${lines} = ${(100 * whole / lines).toFixed(1)}% | phone acts alone on ${kept}/${lines}, right ${keptRight}/${kept}`);
    if (process.env.GRID) for (const sure of [0, .8, .85, .9, .93, .96]) console.log(`  sure ${sure}: ` + [0, .3, .4, .5, .6, .7].map((low) => { const k = marks.filter((m) => m.sure >= sure && m.low >= low); return `low ${low} acts ${k.length} wrong ${k.filter((m) => !m.ok).length}`; }).join(" | "));
    if (process.env.SHOW) console.log(bad.slice(0, 15).join("\n"));
  }
  expect(true).toBe(true);
});

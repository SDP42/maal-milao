import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { train } from "@/lib/ml/forecast";
import { dateAt, sampleSales } from "@/lib/ml/sampleSales";
import { runTool, type Shop } from "@/lib/agent/tools";
import { Call, TOOLS } from "@/lib/agent/types";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { brief } from "@/lib/shop/brief";
import { SAMPLE_FEEDBACK } from "@/lib/shop/feedback";
import { PRODUCTS } from "@/lib/shop/sample";
import { toLatinDigits } from "@/lib/engine/numbers";
import { LANGS } from "./langs";
import { localise } from "./say";

const shop: Shop = { book: SAMPLE_BOOK, feedback: SAMPLE_FEEDBACK, products: PRODUCTS, model: train(sampleSales(), dateAt), now: new Date("2026-12-24T06:00:00Z"), waiting: 1 };
const numbers = (s: string) => (toLatinDigits(s).match(/\d+/g) ?? []).map(Number).sort((a, b) => a - b).join();

const SCRIPT: Record<string, string> = { "bn-IN": "Bengali", "as-IN": "Bengali", "te-IN": "Telugu", "ta-IN": "Tamil", "gu-IN": "Gujarati", "kn-IN": "Kannada", "ml-IN": "Malayalam", "pa-IN": "Gurmukhi", "od-IN": "Oriya", "ur-IN": "Arabic", "ks-IN": "Arabic", "sd-IN": "Arabic", "mni-IN": "Meetei_Mayek", "sat-IN": "Ol_Chiki", "en-IN": "Latin" };
/** Every spoken line, in every language file: it must come out, or fall back, with the same figures. */
describe.each(LANGS.map((l) => l[0]).filter((l) => l !== "hinglish" && l !== "hi-IN"))("%s", (lang) => {
  const dict = JSON.parse(readFileSync(`public/lang/${lang}.json`, "utf8"));
  it("never mixes in letters of another script", () => {
    const strange = new RegExp(`[^\\p{Script=${SCRIPT[lang] ?? "Devanagari"}}\\p{Script=Latin}\\p{Script=Common}\\p{Script=Inherited}]`, "u");
    expect(Object.values(dict as Record<string, string>).filter((v) => strange.test(v))).toEqual([]);
  });
  it("keeps every figure in every answer", async () => {
    const calls = [...TOOLS.map((tool) => ({ tool })), ...["surf", "colgate"].flatMap((item) => (["last_rate", "last_delivery", "stock", "forecast", "order_plan", "sales", "finished", "sell"] as const).map((tool) => ({ tool, item }))), { tool: "dues", supplier: "Shree Traders" }, { tool: "problems", supplier: "Shree Traders" }, { tool: "khata", customer: "Ramesh" }, { tool: "credit", customer: "Ramesh", amount: 100, direction: "paid" }, { tool: "sell", customer: "Sunita", lines: [{ item: "maggi", pieces: 3 }] }];
    const lines = [brief(SAMPLE_BOOK, SAMPLE_FEEDBACK, 1, PRODUCTS, shop.now).hi];
    for (const c of calls) lines.push((await runTool(Call.parse(c), shop)).say.hi);
    let own = 0;
    for (const hi of lines) { const out = localise(hi, lang, dict); if (out !== null) { own++; expect(numbers(out)).toBe(numbers(hi)); expect(out).not.toMatch(/\{\d\}|undefined/); } }
    expect(own).toBeGreaterThan(0);
  });
});

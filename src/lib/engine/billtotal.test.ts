import { describe, expect, it } from "vitest";
import { yesNo } from "@/lib/agent/talk";
import { forRules } from "@/lib/i18n/hindi";
import { SAMPLE_BOOK } from "@/lib/shop/book";
import { pastRates } from "@/lib/shop/book";
import { PRODUCTS, SAMPLE_BILL, SAMPLE_COUNT } from "@/lib/shop/sample";
import { checkDelivery } from "./check";
import { parseCount } from "./count";
import { matchProduct } from "./match";

const check = (change: Partial<typeof SAMPLE_BILL>) => checkDelivery(parseCount(SAMPLE_COUNT), { ...SAMPLE_BILL, ...change }, PRODUCTS, pastRates(SAMPLE_BOOK));
const base = check({}).payable!, total = SAMPLE_BILL.total!;

describe("a printed total that is not the sum of its lines", () => {
  it("leaves the sample bill as it was", () => expect([check({}).added, base]).toEqual([null, 2946]));
  it.each([5, 18])("adds %i%% GST to what came, not to what was missing", (g) => {
    const r = check({ total: Math.round(total * (100 + g)) / 100 });
    expect(r.added?.percent).toBe(g);
    expect(r.payable).toBeCloseTo((base * (100 + g)) / 100, 2);
    expect(r.findings.some((f) => f.kind === "bill_sum")).toBe(false);
  });
  it("asks about any other gap, and takes it once the owner accepts it", () => {
    const asked = check({ total: total - 96 });
    expect([asked.payable, asked.findings.find((f) => f.kind === "bill_sum")?.rupees]).toEqual([null, -96]);
    expect(check({ total: total - 96, extra: -96 }).payable).toBe(base - 96);
  });
  it("keeps the GST when the rates were corrected and the printed amounts no longer count", () => {
    const r = check({ total: 9999, tax: 5, lines: SAMPLE_BILL.lines.map((l) => ({ ...l, amount: null })) });
    expect(r.payable).toBeCloseTo(base * 1.05, 2);
  });
});

it("hears a polite yes as yes, and a no as no", () => {
  expect(["haan likh do na", "kar do na", "हाँ लिख दो ना", "हो", "હા"].map(yesNo)).toEqual(Array(5).fill("yes"));
  expect(["nahi na", "na", "mat likho na", "haan nahi na"].map(yesNo)).toEqual(Array(4).fill("no"));
});

it.each(["सर्फ अठरा, मॅगी चाळीस, पार्ले जी चोवीस", "સર્ફ અઢાર, મેગી ચાલીસ, પારલે જી ચોવીસ"])("counts %s", (said) => {
  const got = parseCount(forRules(said, said)).map((l) => [matchProduct(l.spoken, PRODUCTS).product?.name.split(" ")[0], l.quantity]);
  expect(got.map((g) => g[1])).toEqual([18, 40, 24]);
  expect(got.every((g) => g[0])).toBe(true);
});

it("leaves out small English words from a translated count", () => expect(parseCount("Surf 18 are, Maggi 40, Parle G 24").map((l) => l.quantity)).toEqual([18, 40, 24]));

import { describe, expect, it, vi } from "vitest";
import { DEMO_BOOK } from "@/lib/shop/book";
import { PRODUCTS } from "@/lib/shop/sample";
import { counterSale } from "./run";
import { perform } from "./act";
import { runTool } from "./tools";
import { getBook } from "@/lib/shop/book";
import { stock, today, dayOf } from "@/lib/shop/till";
import { said } from "./said";
import { buyerIn, cashIn, dateIn, isDone, packetsIn, payIn, piecesIn, TILE } from "./tiles";
import type { Shop } from "./tools";

const now = new Date("2026-12-24T06:00:00Z");
const shop = { book: DEMO_BOOK, products: PRODUCTS, feedback: [], model: null, now, waiting: 0, orders: [] } as unknown as Shop;

describe("counting the drawer aloud", () => {
  it.each<[string, Record<number, number>, number | null, number | null]>([
    ["500 ke 4, 200 ke 3, sikke 35", { 500: 4, 200: 3 }, 35, null],
    ["500 ke 4 200 ke 3 100 ke 10 sikke 35", { 500: 4, 200: 3, 100: 10 }, 35, null],
    ["paanch sau ke chaar aur do sau ke teen", { 500: 4, 200: 3 }, null, null],
    ["पांच सौ के चार, सौ के दस, सिक्के पैंतीस", { 500: 4, 100: 10 }, 35, null],
    ["4 note 500 ke", { 500: 4 }, null, null], ["10 note 500 ke", { 500: 10 }, null, null], ["500 note 4", { 500: 4 }, null, null],
    ["10 ke 20", { 10: 20 }, null, null], ["35 rupaye ke sikke", {}, 35, null], ["20 ke sikke", {}, 20, null],
    ["subah 1000 the", {}, null, 1000], ["सुबह गल्ले में हज़ार थे", {}, null, 1000], ["500 ke 4 nahi 5", { 500: 5 }, null, null],
    ["pachas ke do, bees ke paanch", { 50: 2, 20: 5 }, null, null], ["500 ke 4, subah 1000 the", { 500: 4 }, null, 1000],
  ])("%s", (text, notes, coins, opening) => expect(cashIn(text)).toEqual({ notes, coins, opening }));
  it.each(["galle mein 2400 nikle", "kal kya hua", "Ramesh ne 100 diye"])("leaves alone: %s", (text) => expect(cashIn(text)).toEqual({ notes: {}, coins: null, opening: null }));
});

describe("a sale, piece by piece", () => {
  const p = (t: string) => piecesIn(t, PRODUCTS).map((x) => [x.p.name.split(" ")[0], x.n]);
  it("reads items with their number", () => { expect(p("do Maggi aur ek Surf")).toEqual([["Maggi", 2], ["Surf", 1]]); expect(p("Surf 24 karo")).toEqual([["Surf", 24]]); expect(p("Maggi do UPI")).toEqual([["Maggi", 2]]); });
  it("does not count a box as a piece", () => expect(p("do peti Maggi")).toEqual([]));
  it("hears how it was paid", () => { expect(payIn("UPI")).toBe("upi"); expect(payIn("Ramesh ke khaate mein")).toBe("khata"); expect(payIn("नकद")).toBe("cash"); expect(payIn("do Maggi")).toBeNull(); });
  it("hears an old and a new customer", () => { expect(buyerIn("Ramesh ke naam", ["Ramesh"])).toBe("Ramesh"); expect(buyerIn("Kavita ke naam udhaar", ["Ramesh"])).toBe("Kavita"); });
  it("knows when it is finished", () => { expect(isDone("likh do")).toBe(true); expect(isDone("cash band karo")).toBe(true); expect(isDone("do Maggi")).toBe(false); });
});

describe("dates on a packet", () => {
  it.each([["Maggi 12 March 2027", "2027-03-12"], ["12 march", "2027-03-12"], ["barah march", "2027-03-12"], ["मैगी बारह मार्च 2027", "2027-03-12"], ["30 December", "2026-12-30"], ["March 2027", "2027-03-31"], ["12/3/27", "2027-03-12"], ["March 5", "2027-03-05"], ["Maggi 12 March, 10 packet", "2027-03-12"]])("%s", (text, want) => expect(dateIn(text, now)).toBe(want));
  it.each(["31 February", "10 packet", "Maggi"])("refuses: %s", (text) => expect(dateIn(text, now)).toBeNull());
  it("keeps the packets apart from the date", () => { expect(packetsIn("Maggi 12 March, 10 packet")).toBe(10); expect(packetsIn("Maggi 12 March")).toBeNull(); });
});

describe("the khata by voice", () => {
  it.each<[string, string]>([["Ramesh ne 100 diye", "paid"], ["रमेश ने सौ रुपये दिए", "paid"], ["Ramesh ko 50 udhaar", "took"]])("%s", (text, direction) => expect(said(text, shop)).toMatchObject({ tool: "credit", customer: "Ramesh", direction }));
  it("does not mistake a question for an entry", () => expect(said("Ramesh ne 100 diye kya?", shop)).toBeNull());
});

it("every tile says what can be said on it", () => { for (const id of ["sales", "cash", "khata", "stock", "dues", "suppliers", "orders", "customers", "helper", "profit", "expiry", "requests", "report", "jobs", "call"]) expect(TILE[id]?.try.length, id).toBeGreaterThan(0); });

describe("a customer asks, and it is a sale", () => {
  const items = (t: string) => counterSale(t, PRODUCTS)?.lines.map((l) => [l.item.split(" ")[0], l.pieces]) ?? null;
  it.each<[string, [string, number][]]>([["1 Maggi", [["Maggi", 1]]], ["ek Maggi", [["Maggi", 1]]], ["bhaiya ek Maggi dena", [["Maggi", 1]]], ["ek Maggi do", [["Maggi", 1]]], ["एक मैगी दे दो", [["Maggi", 1]]], ["do Maggi aur ek Surf chahiye", [["Maggi", 2], ["Surf", 1]]], ["2 Maggi UPI", [["Maggi", 2]]]])("%s", (t, want) => expect(items(t)).toEqual(want));
  it.each(["Maggi", "Maggi do", "Surf 18 hai", "5 Surf aaye", "Maggi 5 order karo", "2 Maggi kharab nikle", "Maggi ka daam 16", "do peti Maggi", "kitni Maggi 2", "Maggi 2 hatao", "do Maggi Ramesh ke udhaar", "kal 2 Maggi", "2 baje aana", "Maggi 12 March"])("is not one: %s", (t) => expect(counterSale(t, PRODUCTS)).toBeNull());
  it("goes into the day and comes off the shelf, and can be taken back", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    const at = () => { const b = getBook(); return { shelf: stock(b, PRODUCTS).find((s) => s.item.startsWith("Maggi"))!.pieces, total: today(b, dayOf(new Date())).total }; };
    const before = at();
    const { action } = await runTool(counterSale("1 Maggi", PRODUCTS)!, { ...shop, book: getBook(), now: new Date() });
    const back = perform(action as Parameters<typeof perform>[0]);
    expect(back).not.toBeNull();
    expect(at().shelf).toBe(before.shelf - 1);
    expect(at().total).toBeGreaterThan(before.total);
    back!();
    expect(at()).toEqual(before);
    vi.unstubAllGlobals();
  });
});

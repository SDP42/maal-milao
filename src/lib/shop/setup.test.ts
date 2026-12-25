import { describe, expect, it } from "vitest";
import { checkDelivery } from "@/lib/engine/check";
import { readNumber } from "@/lib/engine/numbers";
import { ownModel } from "@/lib/ml/own";
import { accounts, stock } from "./till";
import { catalogue, dues, learn, pastRates, suppliersOf, type Sale } from "./book";
import { addSaid, dontKnow, EMPTY, fromBill, grounded, makeBook, nextAsk, plainNumber, readFully, readItems, shopName } from "./setup";

let k = 0;
const id = () => `n${k++}`;
const now = new Date("2026-12-24T06:00:00Z");
const text = "Surf 1 kilo khareed 120 bikri 140 20 packet, Maggi 70 gram 12 mein khareeda 14 mein bechta hoon 100 packet, चीनी 1 किलो खरीद 42 बिक्री 46 30 पैकेट";

describe("opening a shop by talking", () => {
  it("reads items without the internet", () => expect(readItems(text).items).toEqual([
    { name: "Surf 1kg", buy: 120, sell: 140, pieces: 20 }, { name: "Maggi 70g", buy: 12, sell: 14, pieces: 100 }, { name: "चीनी 1kg", buy: 42, sell: 46, pieces: 30 }]));
  it("uses the AI only when a number is left over", () => {
    const full = (t: string) => readFully(t, readItems(t));
    expect([full(text), full("Surf 1 kg खरीद 120, बिक्री 140, 20 पैकेट, चीनी 1 kg खरीद 42, बिक्री 46."), full("Maggi do peti khareed 12 bikri 14"), full("Surf khareed 120 bikri 140 aur Gupta ko 3000 dena hai"), full("Surf 120 140")]).toEqual([true, true, false, false, false]);
  });
  it("reads spoken money amounts", () => {
    const n = (t: string) => readNumber(t.split(" "), 0)?.value;
    expect([n("teen hazaar paanch sau"), n("3 hazaar 500"), n("5 sau 50"), n("sundar"), n("baavan"), n("bavan"), n("बासठ"), n("twenty five"), n("18 40"), n("bees paanch")]).toEqual([3500, 3500, 550, undefined, 52, 52, 62, 25, 18, 20]);
  });
  it("throws away a price nobody said", () => {
    const g = grounded({ items: [{ name: "Surf 1kg", buy: 120, sell: 145, pieces: null }, { name: "Rin 250g", buy: 10 }], money: [{ who: "Ramesh", side: "customer", amount: 999 }] }, "Surf ek kilo khareed 120");
    expect(g).toMatchObject({ items: [{ name: "Surf 1kg", buy: 120, sell: null }], money: [] });
  });
  it("works out loose packets from boxes only when both were said", () => {
    expect(grounded({ items: [{ name: "Maggi", boxes: 2, pack: 48 }], money: [] }, "Maggi do peti, ek peti mein 48").items[0].pieces).toBe(96);
    expect(grounded({ items: [{ name: "Maggi", boxes: 2, pack: 48 }], money: [] }, "Maggi do peti").items[0].pieces).toBeNull();
  });
  it("asks for what is missing, and takes a bare number as the answer", () => {
    const d = addSaid({ ...EMPTY, name: "Gupta" }, { items: [{ name: "Surf 1kg", buy: 120, pieces: 5 }], money: [] }, id);
    expect(nextAsk(d)).toMatchObject({ kind: "field", field: "sell" });
    expect([plainNumber("140 rupaye"), plainNumber("ek sau chalis"), plainNumber("Maggi 14"), dontKnow("pata nahi")]).toEqual([140, 140, null, true]);
  });
  it("corrects an item said twice, but keeps two sizes apart", () => {
    let d = addSaid(EMPTY, { items: [{ name: "Surf 1kg", sell: 140 }], money: [] }, id);
    d = addSaid(d, { items: [{ name: "Surf 1kg", sell: 145 }, { name: "Surf 500g", sell: 72 }], money: [] }, id);
    expect(d.items.map((i) => [i.name, i.sell])).toEqual([["Surf 1kg", 145], ["Surf 500g", 72]]);
  });
  it("finds the shop's name", () => expect([shopName("Meri dukaan ka naam Gupta Kirana Store hai"), shopName("मेरी दुकान का नाम गुप्ता किराना है।")]).toEqual(["Gupta Kirana Store", "गुप्ता किराना"]));

  const draft = addSaid({ ...EMPTY, name: "Gupta" }, { ...readItems(text), money: [{ who: "Shree Traders", side: "supplier", amount: 3000 }, { who: "Ramesh", side: "customer", amount: 240 }] }, id);
  const book = makeBook(draft, null, now, id);
  it("opens a book with the owner's items, stock, dues and credit", () => {
    expect(catalogue(book).map((p) => p.price)).toEqual([140, 14, 46]);
    expect(stock(book, catalogue(book)).map((s) => s.pieces)).toEqual([20, 100, 30]);
    expect(dues(book)).toMatchObject([{ supplier: "Shree Traders", amount: 3000 }]);
    expect(accounts(book)).toMatchObject([{ customer: "Ramesh", amount: 240 }]);
    expect(suppliersOf(book)).toEqual(["Shree Traders"]);
  });
  it("catches a rate rise on the very first bill", () => {
    const bill = { supplier: "New Agency", number: "1", date: "2026-12-25", total: 1250, lines: [{ text: "SURF 1KG", quantity: 10, unit: "piece" as const, rate: 125, amount: 1250 }] };
    const r = checkDelivery([{ spoken: "Surf", quantity: 9, unit: "piece" }], bill, catalogue(book), pastRates(book));
    expect(r.findings.map((f) => f.kind).sort()).toEqual(["rate_up", "short"]);
  });
  it("adds more items later without losing the book", () => {
    const more = makeBook(addSaid({ ...EMPTY, name: "Gupta" }, { items: [{ name: "Surf 1kg", sell: 150 }, { name: "Rin 250g", buy: 9, sell: 10, pieces: 40 }], money: [] }, id), book, now, id);
    expect(catalogue(more).map((p) => [p.name, p.price])).toEqual([["Surf 1kg", 150], ["Maggi 70g", 14], ["चीनी 1kg", 46], ["Rin 250g", 10]]);
    expect(dues(more)[0].amount).toBe(3000);
  });
  it("leaves a case rate blank when reading an old bill", () => expect(fromBill({ supplier: "A", number: null, date: null, total: null, lines: [{ text: "MAGGI", quantity: 1, unit: "case", rate: 576, amount: 576 }] }).items[0]).toMatchObject({ buy: null, from: "A" }));
  it("has no forecast in the first week, then an average of its own sales", () => {
    const pid = catalogue(book)[0].id;
    const sell = (days: number): Sale[] => Array.from({ length: days }, (_, i) => ({ id: `${i}`, at: new Date(now.getTime() - (i + 1) * 86_400_000).toISOString(), lines: [{ productId: pid, item: "Surf 1kg", pieces: 4, price: 140 }], pay: "cash", customer: null }));
    expect(ownModel({ ...book, sales: sell(5) }, now)).toBeNull();
    const m = ownModel({ ...book, sales: sell(10) }, now)!;
    expect([m.averageOf, m.forecast(pid)?.total, m.forecast(catalogue(book)[1].id)]).toEqual([10, 28, null]);
  });
});

describe("a bill with new items", () => {
  const d = { id: "d1", at: "2026-12-24T07:00:00.000Z", supplier: "Gupta", billNumber: "1", billDate: null, billTotal: 456, agreed: 456, due: null, photo: null, issues: [], items: [{ productId: null, item: "MAGGI 70G", pieces: 38, rate: 12 }, { productId: null, item: "gift", pieces: 1, rate: null }] };
  it("adds what the bill names to the owner's list, and leaves the sample list alone", () => {
    const own = { ...makeBook({ ...EMPTY, name: "Gupta" }, null), };
    const after = learn(own, d);
    expect(after.book.own!.products.map((p) => p.name)).toEqual(["MAGGI 70G"]);
    expect(after.delivery.items.map((i) => !!i.productId)).toEqual([true, false]);
    expect(learn({ ...own, own: undefined }, d).delivery).toBe(d);
  });
});

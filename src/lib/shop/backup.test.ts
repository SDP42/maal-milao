import { describe, expect, it } from "vitest";
import { makeCopy, putBack, readCopy, wipe } from "./backup";
import { DEMO_BOOK } from "./book";

class Shelf { m = new Map<string, string>(); room = Infinity; get length() { return this.m.size; } key = (i: number) => [...this.m.keys()][i] ?? null; getItem = (k: string) => this.m.get(k) ?? null; removeItem = (k: string) => { this.m.delete(k); }; setItem = (k: string, v: string) => { if (v.length > this.room) throw new Error("full"); this.m.set(k, v); }; }
const BOOK = "maal-milao-book-v4";
const full = () => { const s = new Shelf(); s.setItem(BOOK, JSON.stringify(DEMO_BOOK)); s.setItem("maal-milao-prefs", "{}"); s.setItem("someone-else", "x"); return s; };

describe("a copy of the shop", () => {
  it("comes back exactly, on another device", () => {
    const copy = readCopy(makeCopy(full()))!;
    const other = new Shelf();
    expect(putBack(other, copy)).toBe(true);
    expect(JSON.parse(other.getItem(BOOK)!)).toEqual(JSON.parse(JSON.stringify(DEMO_BOOK)));
    expect(other.getItem("someone-else")).toBeNull();
  });
  it("refuses any other file", () => {
    for (const bad of ["", "hello", "{}", JSON.stringify({ app: "maal-milao", v: 1, data: { [BOOK]: "{\"deliveries\":1}" } }), JSON.stringify({ app: "maal-milao", v: 1, data: { evil: "x" } })]) expect(readCopy(bad)).toBeNull();
  });
  it("keeps the old book when the device is full", () => {
    const copy = readCopy(makeCopy(full()))!;
    const s = new Shelf(); s.setItem(BOOK, "old"); s.room = 10;
    expect(putBack(s, copy)).toBe(false);
    expect(s.getItem(BOOK)).toBe("old");
  });
  it("erases only this app's entries", () => { const s = full(); wipe(s); expect([...s.m.keys()]).toEqual(["someone-else"]); });
});

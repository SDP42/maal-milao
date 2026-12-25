import { beforeEach, describe, expect, it } from "vitest";
import { languageIn, steerIn } from "@/lib/agent/screens";
import { change, DEMO_BOOK, getBook } from "./book";
import { setTongue, tongueOf } from "./tongue";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
  change(() => DEMO_BOOK);
});
describe("the supplier's own language", () => {
  it("is remembered for that supplier only, however his name is printed", () => {
    expect(tongueOf(getBook(), "Gupta Agency")).toBeNull();
    setTongue("Gupta Agency", "ta-IN"); setTongue("GUPTA AGENCY", "gu-IN");
    expect([tongueOf(getBook(), "gupta agency"), tongueOf(getBook(), "Shree Traders")]).toEqual(["gu-IN", null]);
    setTongue("Gupta Agency", null);
    expect(getBook().tongues).toEqual({});
  });
  it("is understood when it is named", () => {
    expect(["supplier ko Tamil mein bolo", "भैया को गुजराती में सुना दो", "tell the driver in Bengali", "supplier ko bolo", "Tamil film"].map(languageIn)).toEqual(["ta-IN", "gu-IN", "bn-IN", null, null]);
    expect(steerIn("Tamil mein baat karo")).toEqual({ do: "lang", lang: "ta-IN" });
  });
});

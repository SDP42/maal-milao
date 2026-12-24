import { describe, expect, it } from "vitest";
import { isCalled, isUndo, withoutName, yesNo } from "./talk";

describe("spoken turns", () => {
  it.each(["haan", "Haan likh do", "हाँ", "जी हाँ", "theek hai", "Yes.", "ok"])("%s means yes", (t) => expect(yesNo(t)).toBe("yes"));
  it.each(["nahi", "Nahi, mat likho", "नहीं", "haan nahi ruko", "No.", "galat hai"])("%s means no", (t) => expect(yesNo(t)).toBe("no"));
  it.each(["Surf kitna bacha hai", "haan aur do Maggi bhi likh do usme", "haan 5", "", "Hanuman"])("%s is neither", (t) => expect(yesNo(t)).toBeNull());
  it("hears its name in several scripts", () => {
    expect(isCalled("Munshi, Surf kitna hai")).toBe(true);
    expect(isCalled("मुंशी जी")).toBe(true);
    expect(isCalled("bhaiya ek Maggi dena")).toBe(false);
    expect(withoutName("Munshi, Surf kitna hai")).toBe("Surf kitna hai");
  });
  it("knows a request to take it back", () => { expect(isUndo("wapas lo")).toBe(true); expect(isUndo("Ramesh ka hisaab batao")).toBe(false); });
});

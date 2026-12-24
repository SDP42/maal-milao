import { describe, expect, it } from "vitest";
import { D, J, localise, N, T } from "./say";

const dict = { "{0} को {1} रुपये देने हैं{2}।": "{0}-க்கு {1} ரூபாய் கொடுக்க வேண்டும்{2}.", ", {0} तक": ", {0} வரை", "{0} मंगाना है।": "{0} வாங்க வேண்டும்." };
describe("sentences in other languages", () => {
  it("fills names, amounts and dates into a checked pattern", () => expect(localise(T`${"Shree Traders"} को ${1200} रुपये देने हैं${T`, ${D("2026-12-26")} तक`}।`, "ta-IN", dict)).toBe("Shree Traders-க்கு 1200 ரூபாய் கொடுக்க வேண்டும், 26 டிசம்பர் வரை."));
  it("uses the product's Latin name", () => expect(localise(T`${J([N("सर्फ", "Surf 1kg"), N("मैगी", "Maggi 70g")])} मंगाना है।`, "ta-IN", dict)).toBe("Surf, Maggi வாங்க வேண்டும்."));
  it("does not loop on a list of one, or on an empty one", () => {
    expect(localise(T`${J([N("कोलगेट", "Colgate 100g")])} मंगाना है।`, "ta-IN", dict)).toBe("Colgate வாங்க வேண்டும்.");
    expect(localise(T`${J([T`${N("कोलगेट", "Colgate 100g")} मंगाना है।`], " ")}${""}`, "ta-IN", dict)).toBe("Colgate வாங்க வேண்டும்.");
    expect(localise(J([]), "ta-IN", dict)).toBe("");
  });
  it("returns nothing, not a mix, when a pattern is missing", () => expect(localise(T`${"X"} नया वाक्य ${3}`, "ta-IN", dict)).toBeNull());
});

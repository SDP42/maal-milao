import { describe, expect, it } from "vitest";
import { LIVE_LANGS, spokenLang } from "./voice";
import { isCalled, isUndo, withoutName, yesNo } from "./talk";

describe("spoken turns", () => {
  it.each(["haan", "Haan likh do", "हाँ", "जी हाँ", "theek hai", "Yes.", "ok"])("%s means yes", (t) => expect(yesNo(t)).toBe("yes"));
  it.each(["nahi", "Nahi, mat likho", "नहीं", "haan nahi ruko", "No.", "galat hai"])("%s means no", (t) => expect(yesNo(t)).toBe("no"));
  it.each(["হ্যাঁ", "হয়", "అవును", "हो", "होय", "ஆமாம், எழுது", "સારું, હા", "ಹೌದು", "അതെ", "ਹਾਂ ਜੀ", "ହଁ", "جی ہاں", "ها", "हुन्छ"])("%s means yes in its own language", (t) => expect(yesNo(t)).toBe("yes"));
  it.each(["না", "নালাগে", "వద్దు", "नाही", "नको", "இல்லை", "ના", "ಬೇಡ", "വേണ്ട", "ਨਹੀਂ ਜੀ", "ନାହିଁ", "جی نہیں", "होइन"])("%s means no in its own language", (t) => expect(yesNo(t)).toBe("no"));
  it.each(["तुम कौन हो", "இரண்டு மேகி விற்றேன்", "হ্যাঁ ৫"])("%s is not an answer", (t) => expect(yesNo(t)).toBeNull());
  it.each(["Surf kitna bacha hai", "haan aur do Maggi bhi likh do usme", "haan 5", "", "Hanuman"])("%s is neither", (t) => expect(yesNo(t)).toBeNull());
  it("hears its name in several scripts", () => {
    expect(isCalled("Munshi, Surf kitna hai")).toBe(true);
    expect(isCalled("मुंशी जी")).toBe(true);
    expect(isCalled("bhaiya ek Maggi dena")).toBe(false);
    expect(withoutName("Munshi, Surf kitna hai")).toBe("Surf kitna hai");
  });
  it("knows a request to take it back", () => { expect(isUndo("wapas lo")).toBe(true); expect(isUndo("Ramesh ka hisaab batao")).toBe(false); });
});

describe("the language of a live answer", () => {
  it.each([["સર્ફ કેટલા બાકી છે?", "hinglish", "gu-IN"], ["Surf kitna hai", "ta-IN", "ta-IN"], ["दोन मॅगी विकली", "mr-IN", "mr-IN"], ["আজি কিমান বিক্ৰী", "as-IN", "as-IN"], ["Maggi எவ்வளவு இருக்கு", "hi-IN", "ta-IN"], ["सर्फ़ कितना है", "ta-IN", "hi-IN"]] as const)("%s with %s chosen is %s", (words, chosen, want) => expect(spokenLang(words, chosen)).toBe(want));
  it("greets in every language it offers", () => { for (const l of Object.values(LIVE_LANGS)) expect(l.hello.length).toBeGreaterThan(20); });
});

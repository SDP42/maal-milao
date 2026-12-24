import { describe, expect, it } from "vitest";
import { spokenIn, turnTo, type Ask } from "./follow";

const go = (words: string, more: Partial<Ask> = {}) => turnTo({ now: "hinglish", words, before: null, goods: ["Maggi 70g", "Surf 1kg", "मैगी"], refused: new Set(), ...more });

describe("the language of a sentence", () => {
  it("goes by the letters, whatever the service claims", () => {
    expect(spokenIn("இன்று விற்பனை எவ்வளவு", "hi-IN")).toBe("ta-IN");
    expect(spokenIn("आज की बिक्री कितनी हुई", "gu-IN")).toBe("hi-IN");
    expect(spokenIn("इवत्तु वोत्तु माराटा एष्टु आयतु?", "kn-IN")).toBe("kn-IN");
    expect(spokenIn("आजची विक्री किती झाली", "mr-IN")).toBe("mr-IN");
  });
  it("knows English from Hinglish, and says nothing about bare goods", () => {
    expect(spokenIn("What is today's sale?")).toBe("en-IN");
    expect(spokenIn("aaj ki sale kitni hui")).toBe("hinglish");
    expect(spokenIn("Surf 18, Maggi 40")).toBeNull();
  });
});

describe("answering in it", () => {
  it("follows a clear sentence at once", () => {
    expect(go("இன்று விற்பனை எவ்வளவு")).toBe("ta-IN");
    expect(go("ఈరోజు అమ్మకాలు ఎంత")).toBe("te-IN");
    expect(go("আজ কত বিক্রি হয়েছে", { said: "bn-IN" })).toBe("bn-IN");
    expect(go("आजची विक्री किती झाली", { said: "mr-IN" })).toBe("mr-IN");
    expect(go("What is today's total sale?")).toBe("en-IN");
    expect(go("Inthu motta vilpanai evvalavu aachu?", { said: "ta-IN" })).toBe("ta-IN");
    expect(go("aaj ki kul bikri kitni hui", { said: "mr-IN" })).toBeNull();
  });
  it("stays for short words, goods and Hindi itself", () => {
    expect(go("ஆமாம்")).toBeNull();
    expect(go("மேகி 2 Maggi 3")).toBeNull();
    expect(go("आज की बिक्री कितनी हुई", { said: "hi-IN", now: "hi-IN" })).toBeNull();
  });
  it("comes back to the owner's own choice when Hindi is spoken", () => {
    expect(go("आज की बिक्री कितनी हुई", { now: "ta-IN", mine: "hinglish" })).toBe("hinglish");
    expect(go("आज की बिक्री कितनी हुई", { mine: "hinglish" })).toBeNull();
    expect(go("आज की बिक्री कितनी हुई", { now: "ta-IN", mine: "ta-IN" })).toBe("hi-IN");
  });
  it("asks for a second sentence where neighbours sound alike, and never guesses Urdu", () => {
    const said = "ne-IN", words = "आज कति बिक्री भयो होला";
    expect(go(words, { said })).toBeNull();
    expect(go(words, { said, before: "ne-IN" })).toBe("ne-IN");
    expect(go("آج کتنی بکری ہوئی", { said: "ur-IN", before: "ur-IN" })).toBeNull();
  });
  it("does not return to a language the owner sent away", () => { expect(go("இன்று விற்பனை எவ்வளவு", { refused: new Set(["ta-IN"]) })).toBeNull(); });
  it("answers Hindi in the letters it was asked in, when nothing was chosen", () => {
    expect(go("आज की बिक्री कितनी हुई")).toBe("hi-IN");
    expect(go("aaj ki bikri kitni hui", { now: "hi-IN" })).toBe("hinglish");
    expect(go("आज की बिक्री कितनी हुई", { refused: new Set(["hi-IN"]) })).toBeNull();
  });
  it("needs only two words when the letters leave no doubt", () => {
    expect(go("விற்பனை எவ்வளவு?")).toBe("ta-IN");
    expect(go("વેચાણ કેટલું?")).toBe("gu-IN");
  });
  it("knows Marathi, and regional languages typed in English letters", () => {
    expect(go("आज किती विक्री झाली?")).toBe("mr-IN");
    expect(go("aaje ketlu vechan thayu?")).toBe("gu-IN");
    expect(go("innaikku evvalavu vilpanai?")).toBe("ta-IN");
    expect(go("aaj kiti vikri zali")).toBe("mr-IN");
    expect(go("aaj ki kul bikri kitni hui")).toBeNull();
    expect(go("Gupta Agency ko phone karke order do")).toBeNull();
  });
  it("believes typed letters at once", () => {
    expect(go("آج کتنی فروخت ہوئی؟")).toBe("ur-IN");
    expect(go("আজি কিমান বিক্ৰী হ’ল?")).toBe("as-IN");
  });
  it("is not fooled when Hindi is written down in another alphabet", () => {
    expect(spokenIn("আজকে বিক্রি কতী হুই?", "bn-IN")).toBe("hi-IN");
    expect(spokenIn("আজ কত বিক্রি হয়েছে?", "bn-IN")).toBe("bn-IN");
  });
});

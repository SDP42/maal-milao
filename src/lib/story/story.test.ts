import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { steerIn } from "@/lib/agent/screens";
import { addDelivery, change, DEMO_BOOK, getBook, which } from "@/lib/shop/book";
import { CHAPTERS } from "./chapters";
import { rehearse } from "./rehearse";
import { sampleCheck } from "./sample";
import clips from "./clips.json";

const beats = CHAPTERS.flatMap((c) => c.beats);
const file = (name: string) => existsSync(`public/story/${name}.m4a`);

describe("the story", () => {
  it("says the same figures the check works out", () => {
    const r = sampleCheck();
    expect([r.billTotal, r.payable]).toEqual([3196, 2946]);
    expect(beats.find((b) => b.id === "2d")!.say.en).toMatch(/Two thousand nine hundred and forty-six.*three thousand one hundred and ninety-six/);
    expect(beats.find((b) => b.id === "1c")!.say.en).toContain("two hundred and fifty rupees");
  });
  it("has a voice for every line, in both languages", () => {
    for (const b of beats) for (const t of ["en", "hi"]) expect(file(`${b.id}-${t}`), `${b.id}-${t}`).toBe(true);
    for (const b of beats) for (const a of b.acts ?? []) if ("voice" in a) expect(file(a.voice), a.voice).toBe(true);
    for (const n of Object.values(clips as Record<string, string>)) expect(file(n), n).toBe(true);
  });
  it("stands either in the lane or on an app screen, never both", () => { for (const b of beats) expect(!!b.go).toBe(!b.scene); });
  it("changes only a copy of the shop, and puts the real one back", () => {
    const kept = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) } });
    change((b) => ({ ...b, finished: [] }));
    const before = JSON.stringify([...kept]);
    rehearse(true);
    expect(getBook()).toBe(DEMO_BOOK);
    expect(which()).toBe("sample");
    addDelivery({ ...DEMO_BOOK.deliveries[0], id: "story" });
    expect(getBook().deliveries.some((d) => d.id === "story")).toBe(true);
    expect(JSON.stringify([...kept])).toBe(before);
    rehearse(false);
    expect(getBook().finished).toEqual([]);
    expect(getBook().deliveries.some((d) => d.id === "story")).toBe(false);
  });
  it("opens by voice", () => {
    for (const s of ["kahani sunao", "story dikhao", "कहानी सुनाओ", "story mode"]) expect(steerIn(s)).toEqual({ do: "story" });
    expect(steerIn("Ramesh ki kahani kya hai")).toBeNull();
  });
});

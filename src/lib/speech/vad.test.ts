import { describe, expect, it } from "vitest";
import { cutLong, Ears, RATE, resample } from "./vad";

const CHUNK = 640;
/** `parts` are [milliseconds, loudness]. */
function play(ears: Ears, parts: [number, number][], strict = false) {
  const clips: number[] = [];
  let seed = 3;
  for (const [ms, loud] of parts) for (let i = 0; i < ms / 40; i++) {
    const c = Float32Array.from({ length: CHUNK }, () => ((seed = (seed * 16807) % 2147483647) / 1073741823 - 1) * loud);
    const clip = ears.push(c, strict);
    if (clip) clips.push((clip.length / RATE) * 1000);
  }
  return clips;
}

describe("ears", () => {
  it("cuts two sentences into two clips", () => expect(play(new Ears(), [[1000, 0.004], [1500, 0.2], [1200, 0.004], [900, 0.2], [1200, 0.004]])).toHaveLength(2));
  it("keeps a short pause inside one sentence", () => expect(play(new Ears(), [[800, 0.004], [700, 0.2], [500, 0.004], [700, 0.2], [1200, 0.004]])).toHaveLength(1));
  it("ignores a knock on the counter", () => expect(play(new Ears(), [[800, 0.004], [80, 0.5], [1500, 0.004]])).toHaveLength(0));
  it("gets used to a noisy fan", () => expect(play(new Ears(), [[12000, 0.03], [3000, 0.03]]).length).toBeLessThanOrEqual(1));
  it("does not take its own voice from the speaker for a person", () => {
    const echo: [number, number][] = [[2000, 0.008], [900, 0.2], [1200, 0.008]];
    expect(play(new Ears(), echo)).toHaveLength(1);
    const ears = new Ears();
    expect(play(ears, echo, true)).toHaveLength(0);
    expect(ears.talking).toBe(false);
    expect(play(ears, echo)).toHaveLength(1);
  });
  it("never holds more than 24 seconds", () => expect(Math.max(...play(new Ears(), [[500, 0.004], [30000, 0.2], [1200, 0.004]]))).toBeLessThanOrEqual(24_100));
  it("brings 48 kHz down to 16 kHz", () => expect(resample(new Float32Array(4800), 48_000)).toHaveLength(1600));
  it("cuts a long recording at the quiet moment, losing nothing", () => {
    const x = new Float32Array(15 * RATE).fill(0.2);
    x.fill(0, 7 * RATE, 7.4 * RATE);
    const parts = cutLong(x);
    expect(parts.map((p) => p.length).reduce((a, b) => a + b)).toBe(x.length);
    expect(parts).toHaveLength(2);
    expect(parts[0].length / RATE).toBeGreaterThan(6.9);
    expect(parts[0].length / RATE).toBeLessThan(7.5);
  });
});

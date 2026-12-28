/** Finds where someone starts and stops talking, from loudness alone. Works on 16 kHz sound, nothing leaves the phone here. */
export const RATE = 16_000;
export interface VadOptions { startMs: number; endMs: number; maxMs: number; prerollMs: number }
const DEFAULTS: VadOptions = { startMs: 140, endMs: 850, maxMs: 24_000, prerollMs: 320 };

export class Ears {
  level = 0;
  talking = false;
  private noise = 0.006;
  private loud = 0;
  private hush = 0;
  private parts: Float32Array[] = [];
  private length = 0;
  constructor(private readonly options: VadOptions = DEFAULTS) {}

  /** `deaf` is for while our own voice is playing: its echo must not count as someone talking. Returns a finished clip, or null. */
  push(chunk: Float32Array, deaf = false): Float32Array | null {
    if (deaf) { this.reset(); this.level *= 0.6; return null; }
    const { startMs, endMs, maxMs, prerollMs } = this.options;
    const ms = (chunk.length / RATE) * 1000;
    let sum = 0;
    for (const v of chunk) sum += v * v;
    const rms = Math.sqrt(sum / chunk.length);
    const gate = Math.max(0.012, this.noise * 3);
    const voice = rms > (this.talking ? gate * 0.6 : gate);
    this.level = this.level * 0.6 + Math.min(1, rms * 7) * 0.4;
    // The background level is learned while nobody talks. It rises slowly, and falls quickly.
    if (!this.talking) this.noise += (rms - this.noise) * (rms > this.noise ? 0.015 : 0.2);
    this.parts.push(chunk);
    this.length += chunk.length;

    if (!this.talking) {
      this.loud = voice ? this.loud + ms : 0;
      const keep = (prerollMs / 1000) * RATE + (this.loud / 1000) * RATE;
      while (this.parts.length > 1 && this.length - this.parts[0].length >= keep) this.length -= this.parts.shift()!.length;
      if (this.loud >= startMs) { this.talking = true; this.hush = 0; }
      return null;
    }
    this.hush = voice ? 0 : this.hush + ms;
    if (this.hush < endMs && (this.length / RATE) * 1000 < maxMs) return null;
    const clip = new Float32Array(this.length);
    let at = 0;
    for (const p of this.parts) { clip.set(p, at); at += p.length; }
    const spoken = (this.length / RATE) * 1000 - this.hush - prerollMs;
    this.reset();
    return spoken >= 260 ? clip : null;
  }
  reset() { this.talking = false; this.loud = this.hush = this.length = 0; this.parts = []; }
}

export function resample(input: Float32Array, from: number): Float32Array {
  if (from === RATE) return input.slice();
  const step = from / RATE;
  const out = new Float32Array(Math.floor(input.length / step));
  for (let i = 0; i < out.length; i++) {
    // Averages the samples in between, so high sounds do not fold down into the voice.
    const a = Math.floor(i * step);
    const b = Math.max(a + 1, Math.floor((i + 1) * step));
    let s = 0;
    for (let k = a; k < b; k++) s += input[k];
    out[i] = s / (b - a);
  }
  return out;
}

export function wav(samples: Float32Array): Blob {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}

/** Cuts a long recording at its quietest moment, so every piece fits the 10 seconds our own model hears. */
export function cutLong(x: Float32Array, most = 9.6 * RATE): Float32Array[] {
  const out: Float32Array[] = [];
  const step = RATE / 10;
  let at = 0;
  while (x.length - at > most) {
    let best = at + most, quiet = Infinity;
    for (let i = at + most / 2; i + step <= at + most; i += step) {
      let sum = 0;
      for (let k = 0; k < step; k++) sum += x[i + k] ** 2;
      if (sum <= quiet) { quiet = sum; best = i + step / 2; }
    }
    out.push(x.slice(at, best));
    at = best;
  }
  out.push(x.slice(at));
  return out;
}

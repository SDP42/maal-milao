import type { Line } from "@/lib/speech/lines";

/**
 * Lets an outside voice (the ElevenLabs agent) speak for Munshi. Our code still decides every sentence.
 * An automation step waits here until the outside voice has said it and asks for the next one.
 */
export class Mouth {
  private lines: Line[] = [];
  private held: (() => void)[] = [];
  private woken: (() => void) | null = null;

  /** `hold` keeps the caller waiting until `next` is called. */
  say(line: Line, hold: boolean): Promise<boolean> {
    this.lines.push(line);
    this.woken?.();
    return hold ? new Promise((done) => this.held.push(() => done(true))) : Promise.resolve(true);
  }
  /** What has to be said now. Waits a little for the next step to finish its work. */
  async take(ms = 8_000, as: (line: Line) => string = (l) => l.hi): Promise<string> {
    if (!this.lines.length) await new Promise<void>((done) => { const t = setTimeout(done, ms); this.woken = () => { clearTimeout(t); done(); }; });
    this.woken = null;
    return this.lines.splice(0).map(as).join(" ");
  }
  /** The last sentence was spoken, so the work may go on. */
  next() { this.held.splice(0).forEach((go) => go()); }
}

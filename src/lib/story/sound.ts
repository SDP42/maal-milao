import clips from "./clips.json";

/** Lines Munshi says during the story, spoken once by a computer voice and kept as small files. */
const SAID = clips as Record<string, string>;
let player: HTMLAudioElement | null = null;
let finish: (heard: boolean) => void = () => {};
let muted = false;
let held = false;

/** One player for every voice in the story: phones allow sound only from an element the person has already started. */
export function play(name: string): Promise<boolean> {
  stop();
  return new Promise((done) => {
    const over = (heard: boolean) => { if (finish === over) finish = () => {}; done(heard); };
    finish = over;
    const a = (player ??= new Audio());
    a.onended = () => over(true);
    a.onerror = () => over(false);
    a.muted = muted;
    a.src = `/story/${name}.m4a`;
    if (!held) a.play().catch(() => over(false));
  });
}
export function stop() { player?.pause(); const f = finish; finish = () => {}; f(false); }
export function hold(on: boolean) { held = on; if (!player?.src || player.ended) return; if (on) player.pause(); else void player.play().catch(() => {}); }
export function mute(on: boolean) { muted = on; if (player) player.muted = on; }

let munshi: Promise<unknown> | null = null;
/** Null when this line has no file, so the phone's own voice can say it. */
export function munshiClip(hi: string): Promise<boolean> | null { return SAID[hi] ? play(SAID[hi]) : null; }
export const isMuted = () => muted;
/** Marks how long Munshi is talking, so the story waits for her. */
export function during<T>(talk: Promise<T>): Promise<T> { munshi = talk; void talk.finally(() => { if (munshi === talk) munshi = null; }); return talk; }
export const munshiTalks = () => munshi;

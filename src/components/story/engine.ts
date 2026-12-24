import { rehearse, rehearsing } from "@/lib/story/rehearse";
import { hold, munshiTalks, mute, play, stop } from "@/lib/story/sound";
import { CHAPTERS, type Act, type Beat, type Tongue } from "@/lib/story/chapters";
import { pick } from "@/components/app/follow";

export interface Showing {
  chapter: number; beat: number;
  /** The shutter is down, with the chapter's name on it. */
  shut: boolean;
  /** Words of the narrator, and of the person using the app. */
  words: string; spoken: string;
  spot: string | null; hand: { x: number; y: number; down: boolean } | null;
}
export interface Story { on: Showing | null; tongue: Tongue; paused: boolean; quiet: boolean }
let story: Story = { on: null, tongue: "en", paused: false, quiet: false };
export const OFF: Story = story;
const listeners = new Set<() => void>();
const set = (next: Partial<Story>) => { story = { ...story, ...next }; listeners.forEach((l) => l()); };
const show = (next: Partial<Showing>) => { if (story.on) set({ on: { ...story.on, ...next } }); };
export const storyNow = () => story;
export const onStory = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

let go: (path: string) => void = () => {};
let links: () => Promise<Record<"parchi" | "gino" | "bolo", string>> = async () => ({ parchi: "/", gino: "/", bolo: "/" });
export function connect(router: typeof go, guest: typeof links) { go = router; links = guest; }

/** Each start or jump gets a new number. Work from an older one stops at its next step. */
let run = 0;
let hurry = false;
let wake: (() => void)[] = [];
const freed = () => { const all = wake; wake = []; all.forEach((w) => w()); };
/** Waits, unless "next" was pressed. A pause stops the clock. */
async function rest(ms: number, me: number) {
  for (let left = ms; me === run && (story.paused || (left > 0 && !hurry)); left -= 100) {
    if (story.paused) { await new Promise<void>((r) => wake.push(r)); left += 100; } else await new Promise((r) => setTimeout(r, Math.min(100, left)));
  }
}
const seen = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
export const findAll = (sel: string) => { for (const one of sel.split(/,\s*/)) { const hit = [...document.querySelectorAll<HTMLElement>(one)].filter(seen); if (hit.length) return hit; } return []; };
async function until<T>(look: () => T | null | undefined | false, me: number, ms = 9000): Promise<T | null> {
  for (let i = 0; i < ms / 80 && me === run; i++) { const got = look(); if (got) return got; await new Promise((r) => setTimeout(r, 80)); }
  return null;
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Brings a part into the middle of what the caption leaves free. */
async function bring(el: HTMLElement, me: number) {
  // On a phone the sheet slides over the shop, so what stands in the shop is seen from the top.
  if (el.closest(".view")) { if (scrollY > 4) { scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); await rest(650, me); } return; }
  const r = el.getBoundingClientRect(), foot = document.querySelector(".tale")?.getBoundingClientRect().top ?? innerHeight;
  if (r.top > 90 && r.bottom < foot - 24) return;
  el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: r.height > (foot - 90) * 0.8 ? "start" : "center" });
  await rest(calm() ? 50 : 650, me);
}
async function touch(el: HTMLElement, me: number) {
  await bring(el, me);
  const r = el.getBoundingClientRect();
  const at = { x: r.left + Math.min(r.width / 2, 140), y: r.top + r.height / 2 };
  show({ hand: { ...at, down: false } }); await rest(750, me);
  show({ hand: { ...at, down: true } }); await rest(220, me);
}
/** After an action the app may speak. The story lets her finish. */
async function letTalk(me: number) {
  await until(() => munshiTalks(), me, hurry ? 80 : 1600);
  const talk = munshiTalks();
  if (talk) await Promise.race([talk, new Promise((r) => setTimeout(r, 15_000))]);
}
async function act(a: Act, me: number) {
  if ("lang" in a) { pick(a.lang); await rest(900, me); return; }
  const el = await until(() => findAll("speak" in a ? a.into : a.press)[0], me);
  if (!el || me !== run) return;
  if ("press" in a) { await touch(el, me); if (me !== run) return; el.click(); show({ hand: null }); return letTalk(me); }
  const box = el.querySelector("input")!;
  await bring(el, me);
  show({ spoken: a.speak });
  const voice = hurry ? null : play(a.voice);
  const put = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  const letters = [...a.speak];
  for (let i = 1; i <= letters.length && me === run; i++) { put.call(box, letters.slice(0, i).join("")); box.dispatchEvent(new Event("input", { bubbles: true })); await rest(45, me); }
  await voice;
  if (me !== run) return;
  put.call(box, a.speak); box.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 60));
  box.form?.requestSubmit();
  await letTalk(me);
  show({ spoken: "" });
}
const pathOf = async (b: Beat) => (!b.go ? "/kahani" : b.go.startsWith("/") ? b.go : (await links())[b.go as "parchi"]);
async function arrive(b: Beat, me: number) {
  const to = await pathOf(b);
  if (me !== run) return;
  if (location.pathname !== to.split("#")[0]) { go(to); await until(() => location.pathname === to.split("#")[0], me); }
}

async function perform(chapter: number, me: number) {
  for (let c = chapter; c < CHAPTERS.length && me === run; c++) {
    const { beats } = CHAPTERS[c];
    hurry = false;
    set({ on: { chapter: c, beat: 0, shut: true, words: "", spoken: "", spot: null, hand: null } });
    await rest(1000, me);
    await arrive(beats[0], me);
    if (me !== run) return;
    await new Promise((r) => setTimeout(r, 250));
    // The page is in place, so its old work can be put away.
    rehearse(true);
    if (story.tongue === "hi") pick("hi-IN");
    await rest(1500, me);
    scrollTo(0, 0);
    show({ shut: false });
    hurry = false;
    await rest(900, me);
    for (let i = 0; i < beats.length && me === run; i++) {
      const b = beats[i];
      hurry = false;
      show({ beat: i, words: "", spoken: "", spot: null, hand: null });
      await arrive(b, me);
      for (const a of b.acts ?? []) { if (me !== run) return; await act(a, me); }
      if (me !== run) return;
      if (b.spot) { const el = await until(() => findAll(b.spot!)[0], me, 4000); if (el) await bring(el, me); show({ spot: b.spot }); }
      show({ words: b.say[story.tongue], hand: null });
      const from = Date.now();
      const heard = hurry ? true : await play(`${b.id}-${story.tongue}`);
      // Without sound the words still stay long enough to be read.
      if (!heard) await rest(Math.max(0, 1500 + b.say.en.length * 48 - (Date.now() - from)), me);
      await rest(i + 1 === beats.length && c + 1 === CHAPTERS.length ? 1e9 : 650, me);
    }
  }
  if (me === run) leave();
}

export function begin(chapter = 0) { stop(); hold(false); hurry = false; set({ paused: false }); freed(); void perform(chapter, ++run); }
/** Finishes this part at once. What the hand has to do is still done. */
export function next() { hurry = true; if (story.paused) pause(false); stop(); }
/** Back to the start of the chapter, or to the one before. */
export function back() { const s = story.on; if (s) begin(s.beat > 0 ? s.chapter : Math.max(0, s.chapter - 1)); }
export function pause(on: boolean) { set({ paused: on }); hold(on); if (!on) freed(); }
export function quieten(on: boolean) { set({ quiet: on }); mute(on); }
export function speakIn(tongue: Tongue) { set({ tongue }); }
export function leave(to?: string) {
  run++; stop(); hold(false); set({ on: null, paused: false }); freed();
  if (rehearsing()) rehearse(false);
  if (to) go(to); else if (location.pathname !== "/kahani") go("/kahani");
}

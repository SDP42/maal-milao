"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import { listenFull } from "@/components/voice/listen";
import { useEars } from "@/components/voice/useEars";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { perform, type Write } from "@/lib/agent/act";
import { helpers } from "@/lib/agent/client";
import { contactIn, type Wish } from "@/lib/agent/contact";
import { custom, isStop, JOBS, runJob, type Job, type Out, type StepState } from "@/lib/agent/jobs";
import { ask, type Turn } from "@/lib/agent/run";
import { isBye, isCalled, isUndo, withoutName, yesNo } from "@/lib/agent/talk";
import type { Shop } from "@/lib/agent/tools";
import type { Action, Reply } from "@/lib/agent/types";
import { change } from "@/lib/shop/book";
import type { Line } from "@/lib/speech/lines";

export type Mode = "asleep" | "waiting" | "listening" | "thinking" | "speaking";
export interface Talk { q: string; reply: Reply }
export interface LiveStep { name: string; state: StepState; out: Out | null }
export interface Live { id: string; name: string; steps: LiveStep[]; over: "done" | "stopped" | null }
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** After an answer it keeps listening this long without needing its name. */
const OPEN_MS = 20_000;
const DONE: Line = { hi: "लिख दिया।", show: "Likh diya." };
const LEFT: Line = { hi: "ठीक है, नहीं लिखा।", show: "Theek hai, nahi likha." };
const BACK: Line = { hi: "वापस ले लिया।", show: "Wapas le liya." };
const NOTHING: Line = { hi: "वापस लेने को कुछ नहीं है।", show: "Wapas lene ko kuch nahi hai." };
const REFUSED: Line = { hi: "फ़ोन में जगह नहीं है, नहीं लिखा।", show: "Phone mein jagah nahi hai, nahi likha." };
const plain = (say: Line): Reply => ({ say, sources: [], panel: null, lit: null, action: null, trail: [], grounded: true });

export function useMunshi({ shop, greeting, onOpen, onContact }: { shop: Shop; greeting: Line | null; onContact: (wish: Wish) => void; onOpen: (panel: Extract<Action, { do: "open" }>["panel"]) => void }) {
  const { voice, lang } = usePrefs();
  const { speaking, say: ownVoice, quiet } = useSpeaker(voice === "silent");
  /** The automation on now: how to answer its question, and how to stop it. */
  const job = useRef<{ stopped: boolean; answer: ((yes: boolean) => void) | null } | null>(null);
  /** While another voice is lent the mouth, our own stays quiet. */
  const other = useRef<((line: Line, hold: boolean) => Promise<boolean>) | null>(null);
  const lend = useCallback((mouth: ((line: Line, hold: boolean) => Promise<boolean>) | null) => { other.current = mouth; if (!mouth && job.current) job.current.stopped = true; }, []);
  /** While Munshi talks to someone outside, their words go here and not to the shop's own questions. */
  const guest = useRef<((text: string, heard: string) => void) | null>(null);
  const borrow = useCallback((ear: ((text: string, heard: string) => void) | null) => { guest.current = ear; }, []);
  const say = useCallback((line: Line, hold = false) => (other.current ? other.current(line, hold) : ownVoice(line)), [ownVoice]);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [pending, setPending] = useState<Write | null>(null);
  const [takeBack, setTakeBack] = useState<(() => boolean) | null>(null);
  const [busy, setBusy] = useState(false);
  const [talking, setTalking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** The words of someone else in the shop, shown as heard but not answered. */
  const [passed, setPassed] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const holdRef = useRef(false);
  const past = useRef<Turn[]>([]);
  const openUntil = useRef(0);
  const working = useRef(false);
  const state = useRef({ shop, pending, takeBack, onOpen, onContact, lang });
  useEffect(() => { state.current = { shop, pending, takeBack, onOpen, onContact, lang }; });

  const answer = useCallback((q: string, reply: Reply) => {
    setTalk({ q, reply });
    openUntil.current = Date.now() + OPEN_MS;
    void say(reply.say).then(() => { openUntil.current = Math.max(openUntil.current, Date.now() + OPEN_MS); });
  }, [say]);

  const halt = useCallback(() => { const j = job.current; if (!j) return; j.stopped = true; quiet(); j.answer?.(false); }, [quiet]);

  /** Runs a chain of steps. Each step lights its panel, is spoken, and is ticked only once it is really done. */
  const start_ = useCallback(async (plan: Job) => {
    halt();
    const me = { stopped: false, answer: null as ((yes: boolean) => void) | null };
    job.current = me;
    const undos: (() => boolean)[] = [];
    let at: { panel: Reply["panel"]; lit: string | null } = { panel: null, lit: null };
    setPending(null); setTakeBack(null); setPassed(false);
    setLive({ id: plan.id, name: plan.name, over: null, steps: plan.steps.map((s) => ({ name: s.name, state: "wait", out: null })) });
    const run = await runJob(plan, {
      shop: () => state.current.shop,
      stopped: () => me.stopped,
      mark: (i, to, out) => {
        if (job.current !== me) return;
        if (out) at = { panel: out.panel ?? null, lit: out.lit ?? null };
        setLive((l) => l && { ...l, steps: l.steps.map((s, k) => (k === i ? { ...s, state: to, out: out ?? s.out } : s)) });
      },
      speak: async (line) => {
        if (job.current !== me) return;
        setTalk({ q: "", reply: { ...plain(line), ...at } });
        const began = Date.now();
        const heard = await say(line, true);
        // Without a voice the words still stay long enough to be read.
        if (!heard && !me.stopped && !holdRef.current) await pause(Math.max(0, Math.min(3200, 900 + line.show.length * 22) - (Date.now() - began)));
        // Someone is talking: wait for their words before going on.
        for (let i = 0; i < 60 && holdRef.current && !me.stopped; i++) await pause(200);
      },
      confirm: (action) => new Promise<boolean>((done) => { setPending(action); me.answer = (yes) => { me.answer = null; setPending(null); done(yes); }; }),
      write: (action) => { const back = perform(action); if (back) undos.push(back); return !!back; },
    });
    if (job.current !== me) return;
    job.current = null;
    setLive((l) => l && { ...l, over: run.state, steps: l.steps.map((s) => (s.state === "now" || s.state === "ask" ? { ...s, state: "wait" } : s)) });
    if (undos.length) setTakeBack(() => () => undos.reverse().every((u) => u()));
    change((b) => ({ ...b, runs: [{ ...run, id: crypto.randomUUID(), at: new Date().toISOString() }, ...(b.runs ?? [])].slice(0, 20) }));
    openUntil.current = Date.now() + OPEN_MS;
    if (run.state === "done" && plan.id === "delivery_prep") state.current.onOpen("delivery");
  }, [halt, say]);

  const settle = useCallback((yes: boolean, q: string) => {
    if (job.current?.answer) { quiet(); return job.current.answer(yes); }
    const action = state.current.pending;
    setPending(null);
    if (!action) return;
    if (!yes) return answer(q, plain(LEFT));
    const back = perform(action);
    if (!back) return answer(q, plain(REFUSED));
    setTakeBack(() => back);
    const panel = action.do === "set_price" ? "profit" : action.do === "note_expiry" ? "expiry" : action.do === "sell" ? "sales" : action.do === "credit" ? "khata" : "stock";
    answer(q, { ...plain(DONE), panel, lit: action.do === "sell" ? action.lines[0].productId : action.do === "credit" ? null : action.productId });
  }, [answer, quiet]);

  const revert = useCallback((q: string) => {
    const back = state.current.takeBack;
    setTakeBack(null);
    answer(q, plain(back?.() ? BACK : NOTHING));
  }, [answer]);

  /** One full turn. `heard` is what to show, `text` is what our rules read. */
  const hear = useCallback(async (text: string, heard = text) => {
    if (working.current) return;
    working.current = true;
    setBusy(true); setMessage(null); setPassed(false);
    try {
      const now = state.current;
      const choice = now.pending ? yesNo(text) ?? yesNo(heard) : null;
      if (choice) return settle(choice === "yes", heard);
      // While steps are running only "stop", "haan" and "nahi" count, so shop talk cannot derail them.
      if (job.current) { if (isStop(text) || isStop(heard)) halt(); else setPassed(true); return; }
      if (isUndo(text) || isUndo(heard)) return revert(heard);
      const question = withoutName(text) || text;
      const wish = contactIn(question, now.shop);
      if (wish) { setLive(null); setTalk(null); return now.onContact(wish); }
      const reply = await ask(question, past.current, now.shop, helpers, now.lang);
      if (!reply) { setPassed(true); return; }
      const { action } = reply;
      if (action?.do === "run" || action?.do === "many") {
        past.current = [...past.current, { q: question, a: "" }].slice(-3);
        void start_(action.do === "run" ? JOBS[action.job](action.supplier) : custom(action.calls, helpers));
        return;
      }
      setLive(null);
      setPending(action && action.do !== "open" ? action : null);
      past.current = [...past.current, { q: question, a: reply.say.show }].slice(-3);
      answer(heard, reply);
      if (action?.do === "open") now.onOpen(action.panel);
    } finally { working.current = false; setBusy(false); }
  }, [answer, revert, settle, start_, halt]);

  const stopRef = useRef<() => void>(() => {});
  const onClip = useCallback(async (clip: Blob) => {
    setTalking(false);
    if (working.current) { holdRef.current = false; return; }
    const open = !!guest.current || !!job.current || Date.now() < openUntil.current || !!state.current.pending;
    if (open) setBusy(true);
    try {
      const { text, heard } = await listenFull(clip, state.current.lang);
      if (guest.current) { setMessage(null); return guest.current(text, heard); }
      if (isBye(text) || isBye(heard)) return stopRef.current();
      if (!open && !isCalled(text, heard)) return setPassed(true);
      setBusy(false);
      await hear(text, heard);
    } catch (e) { if (open) setMessage(e instanceof Error ? e.message : "Phir se boliye."); } finally {
      holdRef.current = false; if (!working.current) setBusy(false); }
  }, [hear]);
  // Talking over it always wins.
  const onTalk = useCallback(() => { holdRef.current = true; quiet(); setTalking(true); }, [quiet]);
  const { on, start, stop, level } = useEars({ onClip: (c) => void onClip(c), onTalk, onError: setMessage, loudOnly: speaking });
  useEffect(() => { stopRef.current = () => { halt(); quiet(); stop(); }; }, [halt, quiet, stop]);
  useEffect(() => () => { if (job.current) job.current.stopped = true; }, []);

  const toggle = useCallback(async () => {
    if (on) { halt(); quiet(); return stop(); }
    setMessage(null);
    openUntil.current = Date.now() + OPEN_MS;
    await start();
    if (greeting && !talk && !guest.current) answer("", plain(greeting));
  }, [on, halt, quiet, stop, start, greeting, talk, answer]);

  /** Reads out a phone script. The Latin-script text goes to the Hindi voice as it is. */
  const rehearse = useCallback((text: string) => void say({ hi: text, show: text }), [say]);

  const speak = useCallback((line: Line) => void say(line), [say]);

  const mode: Mode = busy ? "thinking" : speaking ? "speaking" : !on ? "asleep" : talking ? "listening" : "waiting";
  return { mode, on, level, talk, pending, canUndo: !!takeBack, message, passed, toggle, hear, settle, revert, rehearse, speak, borrow, tell: say, hush: quiet, live, lend, runJob: start_, halt, clearLive: () => setLive(null) };
}

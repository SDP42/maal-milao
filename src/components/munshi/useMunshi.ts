"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { follow, heardIn } from "@/components/app/follow";
import { prefsNow, usePrefs } from "@/components/app/prefs";
import { isHindi } from "@/lib/i18n/follow";
import { forRules } from "@/lib/i18n/hindi";
import type { LangId } from "@/lib/i18n/langs";
import { listenFull } from "@/components/voice/listen";
import { useEars } from "@/components/voice/useEars";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { perform, type Write } from "@/lib/agent/act";
import { helpers } from "@/lib/agent/client";
import { contactIn, type Wish } from "@/lib/agent/contact";
import { custom, isStop, JOBS, runJob, type Job, type Out, type StepState } from "@/lib/agent/jobs";
import { ask, counterSale, plainSale, quickCall, type Turn } from "@/lib/agent/run";
import { figures } from "@/lib/agent/said";
import { isDrop } from "@/lib/agent/tiles";
import { steerIn, type Steer } from "@/lib/agent/screens";
import { isBye, isCalled, isUndo, withoutName, yesNo } from "@/lib/agent/talk";
import { hindiName, runTool, type Shop } from "@/lib/agent/tools";
import { stock } from "@/lib/shop/till";
import type { Action, Call, Look, Reply, Stop } from "@/lib/agent/types";
import { J, T } from "@/lib/i18n/say";
import { change } from "@/lib/shop/book";
import { checking } from "@/lib/shop/draft";
import type { Line } from "@/lib/speech/lines";

export type Mode = "asleep" | "waiting" | "listening" | "thinking" | "speaking";
export interface Talk { q: string; reply: Reply }
export interface LiveStep { name: string; state: StepState; out: Out | null }
/** A spoken walk through the screens, and how far it has got. */
export interface Tour { stops: Stop[]; at: number }
/** The shelf being counted by voice, one item at a time. */
export interface Round { list: Extract<Action, { do: "count_round" }>["list"]; at: number; got: number[] }
export interface Live { id: string; name: string; steps: LiveStep[]; over: "done" | "stopped" | null }
/** The words, what to show, and whether Munshi was called by name. */
export type Ear = (text: string, heard: string, called: boolean) => boolean | "pass";
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** After an answer it keeps listening this long without needing its name. */
const OPEN_MS = 20_000;
const DONE: Line = { hi: "लिख दिया।", show: "Likh diya." };
const LEFT: Line = { hi: "ठीक है, नहीं लिखा।", show: "Theek hai, nahi likha." };
const BACK: Line = { hi: "वापस ले लिया।", show: "Wapas le liya." };
const NOTHING: Line = { hi: "वापस लेने को कुछ नहीं है।", show: "Wapas lene ko kuch nahi hai." };
const REFUSED: Line = { hi: "फ़ोन में जगह नहीं है, नहीं लिखा।", show: "Phone mein jagah nahi hai, nahi likha." };
const PAUSED: Line = { hi: "ठीक है।", show: "Theek hai." };
const MISSED: Line = { hi: "कितने हैं? सिर्फ़ गिनती बोलिए।", show: "Kitne hain? Sirf ginti boliye." };
const plain = (say: Line): Reply => ({ say, sources: [], panel: null, lit: null, action: null, trail: [], grounded: true });

export function useMunshi({ shop, greeting, counter, onOpen, onContact, onLook, onSteer }: { shop: Shop; greeting: Line | null; /** True on the counter screen, where "1 Maggi" alone is a sale. */ counter: boolean; /** Turns the app to a place, and is done once it can be seen. */ onLook: (look: Look | null) => Promise<void>; onSteer: (steer: Steer) => Line | null; onContact: (wish: Wish) => void; onOpen: (panel: Extract<Action, { do: "open" }>["panel"]) => void }) {
  const { voice, auto } = usePrefs();
  const { speaking, isSpeaking, sound, say: ownVoice, quiet } = useSpeaker(voice === "silent");
  /** The automation on now: how to answer its question, and how to stop it. */
  const job = useRef<{ stopped: boolean; answer: ((yes: boolean) => void) | null } | null>(null);
  /** While another voice is lent the mouth, our own stays quiet. */
  const other = useRef<((line: Line, hold: boolean) => Promise<boolean>) | null>(null);
  const lend = useCallback((mouth: ((line: Line, hold: boolean) => Promise<boolean>) | null) => { other.current = mouth; if (!mouth && job.current) job.current.stopped = true; }, []);
  /** While Munshi talks to someone outside, their words go here and not to the shop's own questions. */
  const guest = useRef<((text: string, heard: string) => void) | null>(null);
  const borrow = useCallback((ear: ((text: string, heard: string) => void) | null) => { guest.current = ear; }, []);
  const say = useCallback((line: Line, hold = false) => (other.current ? other.current(line, hold) : ownVoice(line)), [ownVoice]);
  /** The screen in front hears first: on the delivery page "Surf 18" is a count. True means it was understood there. */
  const page = useRef<{ ear: Ear; always: boolean } | null>(null);
  /** `always` means the page is listening for its own words and needs no "Munshi" first. Returns how to let go. */
  const setEar = useCallback((ear: Ear, always = false) => { const mine = { ear, always }; page.current = mine; return () => { if (page.current === mine) page.current = null; }; }, []);
  const [tour, setTour] = useState<Tour | null>(null);
  const touring = useRef<{ stopped: boolean; jump: number | null; at: number } | null>(null);
  /** Counts confirmed entries, so boxes on a page can start again from what was just written. */
  const [wrote, setWrote] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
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
  const micOn = useRef(false);
  const past = useRef<Turn[]>([]);
  const openUntil = useRef(0);
  const working = useRef(false);
  /** True while a line that was not heard clearly is being answered. */
  const doubt = useRef(false);
  /** The language of the sentence now being answered. Other people's talk must not turn the app, so it waits for a reply. */
  const tongue = useRef<{ to: LangId | null } | null>(null);
  const tune = useCallback(() => { if (tongue.current) follow(tongue.current.to); tongue.current = null; }, []);
  const state = useRef({ shop, pending, takeBack, onOpen, onContact, onLook, onSteer, talk, round, auto, counter });
  useEffect(() => { state.current = { shop, pending, takeBack, onOpen, onContact, onLook, onSteer, talk, round, auto, counter }; });

  const endTour = useCallback(() => { const w = touring.current; if (w) { w.stopped = true; touring.current = null; } setTour(null); }, []);
  /** Goes from stop to stop: turns the screen first, then says what is there. A new sentence can jump, repeat or end it. */
  const walkOn = useCallback(async (stops: Stop[], from = 0) => {
    endTour();
    const me = { stopped: false, jump: null as number | null, at: from };
    touring.current = me;
    for (let i = from; i < stops.length && !me.stopped;) {
      me.at = i;
      setTour({ stops, at: i });
      me.jump = null;
      if (!other.current) await state.current.onLook(stops[i].look);
      if (me.stopped) return;
      setTalk((old) => ({ q: old?.q ?? "", reply: { ...plain(stops[i].say), look: stops[i].look, trail: ["show_screen"] } }));
      const began = Date.now();
      await say(stops[i].say, true);
      // Some phones end their voice at once, or have none: the words still stay long enough to be read.
      if (!me.stopped && me.jump === null && !holdRef.current) await pause(Math.max(0, Math.min(4600, 1200 + stops[i].say.show.length * 30) - (Date.now() - began)));
      // Someone began to speak: wait for their words before going on.
      const cut = holdRef.current;
      for (let k = 0; k < 75 && (holdRef.current || working.current) && !me.stopped; k++) await pause(200);
      if (me.stopped) return;
      if (me.jump !== null) i = Math.max(0, me.jump); else if (!cut) { i++; await pause(250); }
    }
    if (touring.current === me) { touring.current = null; setTour(null); past.current = [...past.current, { q: "", a: stops.map((x) => x.say.show).join(" ").slice(0, 590) }].slice(-3); }
    openUntil.current = Date.now() + OPEN_MS;
  }, [endTour, say]);
  const hop = useCallback((by: number) => { const w = touring.current; if (!w) return; w.jump = w.at + by; quiet(); }, [quiet]);

  const answer = useCallback((q: string, reply: Reply) => {
    tune();
    // In the middle of a delivery the answer is shown there. Turning the page would lose the owner's place.
    if (reply.look && !other.current && !checking()) void state.current.onLook(reply.look);
    setTalk({ q, reply });
    openUntil.current = Date.now() + OPEN_MS;
    void say(reply.say).then(() => { openUntil.current = Math.max(openUntil.current, Date.now() + OPEN_MS); });
  }, [say, tune]);

  const halt = useCallback(() => { const j = job.current; if (!j) return; j.stopped = true; quiet(); j.answer?.(false); }, [quiet]);

  /** Runs a chain of steps. Each step lights its panel, is spoken, and is ticked only once it is really done. */
  const start_ = useCallback(async (plan: Job) => {
    halt(); endTour();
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
        // The microphone rests while she talks, so leave a moment for “ruko” between two steps.
        if (micOn.current && heard && !me.stopped) await pause(1000);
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
  }, [endTour, halt, say]);

  const settle = useCallback((yes: boolean, q: string) => {
    if (job.current?.answer) { quiet(); return job.current.answer(yes); }
    const action = state.current.pending;
    setPending(null);
    if (!action) return;
    if (!yes) return answer(q, plain(LEFT));
    const back = perform(action);
    if (!back) return answer(q, plain(REFUSED));
    setTakeBack(() => back);
    setWrote((n) => n + 1);
    if (!("productId" in action) && action.do !== "sell" && action.do !== "credit") return answer(q, plain(DONE));
    const panel = action.do === "set_price" ? "profit" : action.do === "note_expiry" ? "expiry" : action.do === "sell" ? "sales" : action.do === "credit" ? "khata" : "stock";
    answer(q, { ...plain(DONE), panel, lit: action.do === "sell" ? action.lines[0].productId : "productId" in action ? action.productId : null });
  }, [answer, quiet]);

  const revert = useCallback((q: string) => {
    const back = state.current.takeBack;
    setTakeBack(null);
    setWrote((n) => n + 1);
    answer(q, plain(back?.() ? BACK : NOTHING));
  }, [answer]);

  /** A page answers for itself, in the same voice and the same place on screen. */
  const reply = useCallback((line: Line, q = "") => answer(q, plain(line)), [answer]);
  /** A page asks before it writes, like everything else. */
  const propose = useCallback((action: Write, line: Line, q = "") => { setLive(null); setPending(action); answer(q, plain(line)); }, [answer]);
  /** Clear sales go straight into the book, and the shelf drops with them. "Wapas lo" takes one back. */
  const saleIn = useCallback((question: string) => { const now = state.current; return now.auto ? plainSale(question, now.shop.products) ?? (now.counter ? counterSale(question, now.shop.products) : null) : null; }, []);
  const sellNow = useCallback(async (call: Call, q: string, unsure = false) => {
    const { shop: at } = state.current;
    const f = await runTool(call, at);
    const a = f.action;
    if (a?.do !== "sell") return answer(q, { ...plain(f.say), panel: f.panel });
    setLive(null);
    const have = stock(at.book, at.products);
    const left = a.lines.map((l) => { const s = have.find((x) => x.productId === l.productId); return s ? s.pieces - l.pieces : null; });
    // More than the shelf holds is more likely misheard, so that one is asked.
    if (unsure || left.some((n) => n !== null && n < 0)) { setPending(a); return answer(q, { ...plain(f.say), panel: "sales", trail: ["sell"] }); }
    setPending(null);
    const back = perform(a);
    if (!back) return answer(q, plain(REFUSED));
    setTakeBack(() => back);
    setWrote((n) => n + 1);
    const name = (id: string) => hindiName(at.products.find((p) => p.id === id)!);
    const parts: Line[] = [{ hi: T`${J(a.lines.map((l) => T`${name(l.productId)} ${l.pieces}`))}। ${a.total} रुपये, लिख दिया।`, show: `${a.lines.map((l) => `${l.item} × ${l.pieces}`).join(", ")}. ₹${a.total.toLocaleString("en-IN")}, likh diya.` }];
    const over = call.amount !== null && a.pay === "cash" ? Math.round((call.amount - a.total) * 100) / 100 : 0;
    if (over > 0) parts.push({ hi: T`${over} वापस दीजिए।`, show: `₹${over} wapas dijiye.` });
    if (over < 0) parts.push({ hi: T`${-over} रुपये और लीजिए।`, show: `₹${-over} aur lijiye.` });
    if (left.length === 1 && left[0] !== null) parts.push({ hi: T`शेल्फ पर ${left[0]} बचे।`, show: `Shelf par ${left[0]} bache.` });
    answer(q, { ...plain({ hi: J(parts.map((x) => x.hi), " "), show: parts.map((x) => x.show).join(" ") }), panel: "sales", lit: a.lines[0].productId, trail: ["sell"] });
  }, [answer]);
  const askNext = useCallback((q: string, r: Round, before?: Line) => {
    const p = state.current.shop.products.find((x) => x.id === r.list[r.at].productId);
    const next: Line = { hi: T`${p ? hindiName(p) : r.list[r.at].item} कितने हैं?`, show: `${r.list[r.at].item} kitne hain?` };
    answer(q, plain(before ? { hi: J([before.hi, next.hi], " "), show: `${before.show} ${next.show}` } : next));
  }, [answer]);
  /** One count in the round. The number is said back at once, with the gap, and all of it waits for one "haan" at the end. */
  const counted = useCallback((q: string, r: Round, n: number | null) => {
    const { expected } = r.list[r.at];
    const got = [...r.got, n ?? -1];
    const back: Line | undefined = n === null ? undefined : n === expected ? { hi: T`${n}, बराबर है।`, show: `${n}, barabar hai.` } : n < expected ? { hi: T`${n}। हिसाब से ${expected} थे, ${expected - n} कम हैं।`, show: `${n}. Hisaab se ${expected} the, ${expected - n} kam hain.` } : { hi: T`${n}। हिसाब से ${expected} थे, ${n - expected} ज़्यादा हैं।`, show: `${n}. Hisaab se ${expected} the, ${n - expected} zyada hain.` };
    if (r.at + 1 < r.list.length) { const next = { ...r, at: r.at + 1, got }; setRound(next); return askNext(q, next, back); }
    setRound(null);
    const list = r.list.map((x, i) => ({ productId: x.productId, item: x.item, pieces: got[i] })).filter((x) => x.pieces >= 0);
    if (!list.length) return answer(q, plain(LEFT));
    setPending({ do: "shelf_many", list });
    const end: Line = { hi: T`${list.length} गिनती हो गईं। लिख दूं?`, show: `${list.length} ginti ho gayin. Likh doon?` };
    answer(q, plain(back ? { hi: J([back.hi, end.hi], " "), show: `${back.show} ${end.show}` } : end));
  }, [answer, askNext]);

  /** One full turn. `heard` is what to show, `text` is what our rules read. */
  const hear = useCallback(async (given: string, heard = given, said?: LangId) => {
    const text = forRules(given, heard, said);
    if (working.current) return;
    working.current = true;
    setBusy(true); setMessage(null); setPassed(false);
    try {
      const now = state.current;
      tongue.current = { to: heardIn(heard, said) };
      const choice = now.pending ? yesNo(text) ?? yesNo(heard) : null;
      if (choice) return settle(choice === "yes", heard);
      // While steps are running only "stop", "haan" and "nahi" count, so shop talk cannot derail them.
      if (job.current) { if (isStop(text) || isStop(heard)) halt(); else setPassed(true); return; }
      const question = withoutName(text) || text;
      // "Maggi hatao" on an open tile is about that item, not about the last entry.
      if (page.current && isDrop(question) && question.trim().includes(" ") && page.current.ear(question, heard, isCalled(text, heard)) === true) return;
      if (isUndo(text) || isUndo(heard)) return revert(heard);
      const steer = steerIn(question);
      const called = isCalled(text, heard);
      if (now.round) {
        if (isStop(question)) { setRound(null); return answer(heard, plain(LEFT)); }
        const n = figures(question);
        if (steer?.do === "next" || /nahi pata|pata nahi|नहीं पता|पता नहीं|don.?t know/i.test(question)) return counted(heard, now.round, null);
        if (n.length === 1 && Number.isInteger(n[0]) && n[0] <= 10_000) return counted(heard, now.round, n[0]);
        if (steer?.do === "again") return askNext(heard, now.round);
        if (!called) return answer(heard, plain(MISSED));
        setRound(null);
      }
      if (touring.current) {
        if (isStop(question)) { quiet(); endTour(); setTalk({ q: heard, reply: plain(PAUSED) }); return; }
        if (steer?.do === "next" || steer?.do === "back" || steer?.do === "again") return hop(steer.do === "next" ? 1 : steer.do === "back" ? -1 : 0);
        // An open tile can be used while it is still being read out.
        if (!steer && page.current?.ear(question, heard, called) === true) return endTour();
        // Shop talk does not end the reading. A name, or words the phone knows, does.
        if (!steer && !called && !saleIn(question) && !quickCall(question, now.shop) && !contactIn(question, now.shop)) { setPassed(true); return; }
        endTour();
      }
      if (isStop(question)) { quiet(); return; }
      if (steer) {
        if (steer.do === "again") { const old = now.talk?.reply.say; if (old) void say(old); return; }
        const line = now.onSteer(steer);
        if (line) answer(heard, plain(line));
        return;
      }
      const took = page.current?.ear(question, heard, called);
      if (took === true) return tune();
      // "Haan" with nothing to confirm is not a question for the model.
      if (!now.pending && yesNo(question) && question.trim().split(/\s+/).length <= 2) { setPassed(true); return; }
      const sale = saleIn(question);
      if (sale) return await sellNow(sale, heard, doubt.current);
      // The microphone stays open for a page. Other people's talk is let pass and never sent on.
      if (took === "pass" || (page.current?.always && !called && Date.now() >= openUntil.current && !quickCall(question, now.shop) && !contactIn(question, now.shop))) { setPassed(true); return; }
      const wish = contactIn(question, now.shop);
      if (wish) { tune(); setLive(null); setTalk(null); return now.onContact(wish); }
      const got = await ask(question, past.current, now.shop, helpers, tongue.current?.to ?? prefsNow().lang, isHindi(tongue.current?.to ?? prefsNow().lang) ? undefined : heard);
      if (!got) { setPassed(true); return; }
      tune();
      const { action } = got;
      if (action?.do === "run" || action?.do === "many") {
        past.current = [...past.current, { q: question, a: "" }].slice(-3);
        void start_(action.do === "run" ? JOBS[action.job](action.supplier) : custom(action.calls, helpers));
        return;
      }
      if (action?.do === "walk") { setLive(null); setPending(null); setTalk({ q: heard, reply: got }); void walkOn(action.stops); return; }
      if (action?.do === "count_round") { const r: Round = { list: action.list, at: 0, got: [] }; setLive(null); setPending(null); setRound(r); if (got.look) void now.onLook(got.look); return askNext(heard, r, got.say); }
      setLive(null);
      setPending(action && action.do !== "open" ? action : null);
      past.current = [...past.current, { q: question, a: got.say.show }].slice(-3);
      answer(heard, got);
      if (action?.do === "open") now.onOpen(action.panel);
    } finally { working.current = false; tongue.current = null; setBusy(false); }
  }, [answer, askNext, counted, saleIn, sellNow, endTour, hop, quiet, revert, say, settle, start_, halt, walkOn, tune]);

  const stopRef = useRef<() => void>(() => {});
  const onClip = useCallback(async (clip: Blob) => {
    setTalking(false);
    if (working.current) { holdRef.current = false; return; }
    const open = !!guest.current || !!page.current?.always || !!touring.current || !!state.current.round || !!job.current || Date.now() < openUntil.current || !!state.current.pending;
    if (open) setBusy(true);
    try {
      const { text, heard, lang, unsure } = await listenFull(clip, prefsNow().lang);
      // A "haan", an undo or someone else's words must be clear before they count.
      if (unsure && (guest.current || yesNo(text) || isUndo(text))) throw new Error("Saaf nahi suna. Zara paas se phir boliye.");
      doubt.current = !!unsure;
      if (guest.current) { setMessage(null); return guest.current(text, heard); }
      if (isBye(text) || isBye(heard)) return stopRef.current();
      if (!open && !isCalled(text, heard) && !saleIn(text)) return setPassed(true);
      setBusy(false);
      await hear(text, heard, lang);
    } catch (e) { if (open) setMessage(e instanceof Error ? e.message : "Phir se boliye."); } finally {
      doubt.current = false; holdRef.current = false; if (!working.current) setBusy(false); }
  }, [hear, saleIn]);
  const onTalk = useCallback(() => { holdRef.current = true; quiet(); setTalking(true); }, [quiet]);
  const onLost = useCallback(() => { holdRef.current = false; setTalking(false); }, []);
  const { on, start, stop, level } = useEars({ onClip: (c) => void onClip(c), onTalk, onLost, onError: setMessage, speaking: isSpeaking });
  useEffect(() => { micOn.current = on; }, [on]);
  useEffect(() => { stopRef.current = () => { halt(); endTour(); quiet(); stop(); }; }, [endTour, halt, quiet, stop]);
  useEffect(() => () => { if (job.current) job.current.stopped = true; }, []);

  const toggle = useCallback(async () => {
    if (on) { halt(); endTour(); quiet(); return stop(); }
    setMessage(null);
    openUntil.current = Date.now() + OPEN_MS;
    await start();
    if (greeting && !talk && !guest.current) answer("", plain(greeting));
  }, [on, halt, endTour, quiet, stop, start, greeting, talk, answer]);

  /** Reads out a phone script. The Latin-script text goes to the Hindi voice as it is. */
  const rehearse = useCallback((text: string) => void say({ hi: text, show: text }), [say]);

  const speak = useCallback((line: Line) => void say(line), [say]);

  const mode: Mode = busy ? "thinking" : speaking ? "speaking" : !on ? "asleep" : talking ? "listening" : "waiting";
  return { reply, propose, wrote, mode, sound, on, level, talk, pending, canUndo: !!takeBack, message, passed, toggle, hear, settle, revert, rehearse, speak, borrow, tell: say, /** Says a line in a language of someone else, such as the supplier's man. */ tellIn: ownVoice, hush: quiet, live, lend, setEar, tour, hop, endTour: () => { quiet(); endTour(); }, round, listen: start, forget: () => { quiet(); setTalk(null); setTakeBack(null); state.current.onLook(null); }, runJob: start_, halt, clearLive: () => setLive(null) };
}

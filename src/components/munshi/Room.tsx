"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import { begin, blank, choose, keep, KIND, missions, NEED, offer, opening, promises, respond, RESULT, samples, settleTalk, shopName, understand, wrapUp, cheapest, type Heard, type Mission, type State, type Told, type Wish } from "@/lib/agent/contact";
import { isStop } from "@/lib/agent/jobs";
import { yesNo } from "@/lib/agent/talk";
import type { Shop } from "@/lib/agent/tools";
import { useLang } from "@/lib/i18n/local";
import { addDays } from "@/lib/shop/events";
import { dayOf } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import type { useMunshi } from "./useMunshi";

/** show: both sides are played. you: someone here answers as the other person. real: a phone on speaker lies beside this one. */
type Way = "show" | "you" | "real";
type Phase = "plan" | "ring" | "talk" | "over";
interface Said { who: "munshi" | "other"; line: Line | null; text: string }
const WAYS: [Way, string, string][] = [["show", "Namoona dekho", "Dono taraf ki baat app bolegi"], ["you", "Aap jawab dijiye", "Aap supplier ya grahak banein aur bolkar jawab dein"], ["real", "Asli phone, speaker par", "Doosre phone se call lagaiye aur speaker on karke paas rakhiye"]];
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const date = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", weekday: "short" });
const first = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** The Indian ringing tone, made here so nothing has to load. */
function ring(ms: number): () => void {
  try {
    const ctx = new AudioContext();
    const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination);
    for (const f of [400, 425]) { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(gain); o.start(); }
    for (const at of [0, 0.6]) { gain.gain.setValueAtTime(0.05, ctx.currentTime + at); gain.gain.setValueAtTime(0, ctx.currentTime + at + 0.4); }
    const end = setTimeout(() => void ctx.close(), ms);
    return () => { clearTimeout(end); if (ctx.state !== "closed") void ctx.close(); };
  } catch { return () => {}; }
}
/** A second, lower phone voice for the sample answers. */
function other(text: string): Promise<boolean> {
  const all = globalThis.speechSynthesis?.getVoices() ?? [];
  const voice = all.filter((v) => /^(hi|en)[-_]IN/.test(v.lang)).sort((a, b) => Number(/^en/.test(b.lang)) - Number(/^en/.test(a.lang)))[0];
  if (!voice) return Promise.resolve(false);
  return new Promise((done) => { const u = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang, pitch: 0.6, rate: 1.05 }); u.onend = () => done(true); u.onerror = () => done(false); speechSynthesis.speak(u); });
}
/** Asks the model to read a reply our rules could not. Whatever it finds must be repeated back before it counts. */
async function think(asked: string, text: string, today: string): Promise<Heard | null> {
  try {
    const r = await fetch("/api/reply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ asked, text, today }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const x = (await r.json()) as { answer: string; days: number | null; amount: number | null };
    return { yes: x.answer === "yes", no: x.answer === "no", by: x.days === null ? null : addDays(today, x.days), amount: x.amount, asks: x.answer === "question" ? "what" : null, out: x.answer === "stop" || x.answer === "wrong" || x.answer === "later" ? x.answer : null, doubt: true };
  } catch { return null; }
}

export default function Room({ m, shop, wish, onClose, onNumber }: { m: ReturnType<typeof useMunshi>; shop: Shop; wish: Wish | null; onClose: () => void; onNumber: () => void }) {
  const { t, show } = useLang();
  const { voice } = usePrefs();
  const [all] = useState(() => missions(shop));
  const [picked, setPicked] = useState<string[]>(() => choose(all, wish));
  const [way, setWay] = useState<Way>("show");
  const [phase, setPhase] = useState<Phase>("plan");
  const [queue, setQueue] = useState<Mission[]>([]);
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState<Said[]>([]);
  const [now, setNow] = useState<State | null>(null);
  const [told, setTold] = useState<Told[]>([]);
  const [turn, setTurn] = useState<"munshi" | "other" | "wait" | null>(null);
  const [typed, setTyped] = useState("");
  const [saved, setSaved] = useState<"no" | "yes" | "left" | "failed">("no");
  const [seconds, setSeconds] = useState(0);
  const token = useRef(0);
  const reply = useRef<((text: string) => void) | null>(null);
  /** Words that came while Munshi was still finishing her sentence. */
  const early = useRef<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const { tell, hush, borrow } = m;
  const shopIs = shopName(shop.book);
  const person = queue[at] ?? null;
  const ready = all.filter((x) => picked.includes(x.id));
  const blocked = way === "real" ? ready.filter((x) => x.hold) : [];
  const waitingFor = promises(shop.book, shop.now);

  useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => { log.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [said, turn]);
  useEffect(() => { if (phase !== "talk") return; const each = setInterval(() => setSeconds((s) => s + 1), 1000); return () => clearInterval(each); }, [phase, at]);
  const stop = useCallback(() => { token.current++; reply.current = null; early.current = null; hush(); globalThis.speechSynthesis?.cancel(); }, [hush]);
  useEffect(() => () => stop(), [stop]);
  // Opened by voice, it asks aloud and waits for "haan".
  const [greet] = useState(() => (wish ? offer(choose(all, wish).length) : null));
  useEffect(() => { if (!greet) return; const wait = setTimeout(() => void tell(greet), 300); return () => clearTimeout(wait); }, [greet, tell]);
  const close = useCallback(() => { stop(); onClose(); }, [stop, onClose]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, [close]);

  const start = async () => {
    const list = ready.filter((x) => way !== "real" || !x.hold);
    if (!list.length) return;
    stop();
    const mine = token.current;
    const gone = () => token.current !== mine;
    const speak = async (line: Line) => {
      setTurn("munshi"); setSaid((s) => [...s, { who: "munshi", line, text: "" }]);
      const began = Date.now();
      const heard = await tell(line);
      // Some browsers say a voice has finished at once, so the words always stay long enough to read.
      if (!gone() && early.current === null) await pause(Math.max(0, Math.min(4200, 900 + line.show.length * 30) * (heard ? 0.7 : 1) - (Date.now() - began)));
    };
    const hearThem = async (mission: Mission, state: State, nth: number): Promise<string> => {
      if (way !== "show") { setTurn("wait"); if (early.current !== null) { const w = early.current; early.current = null; return w; } return new Promise((done) => { reply.current = done; }); }
      const text = samples(mission, state, nth)[0];
      setTurn("wait"); await pause(700);
      if (gone()) return text;
      setTurn("other"); setSaid((s) => [...s, { who: "other", line: null, text }]);
      const began = Date.now();
      if (voice !== "silent") await other(text);
      if (!gone()) await pause(Math.max(0, 900 + text.length * 40 - (Date.now() - began)));
      return text;
    };
    setQueue(list); setTold([]); setSaved("no");
    const done: Told[] = [];
    const today = dayOf(new Date());
    for (const [i, mission] of list.entries()) {
      setAt(i); setSaid([]); setSeconds(0); let state = begin(mission); setNow(state); setTurn(null);
      if (way !== "real") { setPhase("ring"); const quiet = voice === "silent" ? () => {} : ring(1900); await pause(2000); quiet(); if (gone()) return; }
      setPhase("talk");
      const hello = opening(mission, shopIs);
      await speak(hello);
      if (gone()) return;
      let asked = hello.show, words = "";
      for (;;) {
        const text = await hearThem(mission, state, i);
        if (gone()) return;
        if (way !== "show") setSaid((s) => [...s, { who: "other", line: null, text }]);
        words = [words, text].filter(Boolean).join(" / ");
        let h = understand(text, today);
        if (blank(h)) { setTurn(null); h = (await think(asked, text, today)) ?? h; if (gone()) return; }
        const move = respond(mission, state, h, shopIs);
        state = move.state; setNow(state); asked = move.say.show;
        await speak(move.say);
        if (gone()) return;
        if (move.over) { done.push({ mission, state, result: move.over, words }); setTold([...done]); break; }
      }
      setTurn(null); await pause(700);
      if (gone()) return;
    }
    setPhase("over"); setTurn("munshi");
    await tell(wrapUp(done));
    if (!gone()) setTurn(null);
  };
  const answer = (text: string) => { const clean = text.trim(); if (!clean) return; setTyped(""); if (reply.current) { const go = reply.current; reply.current = null; go(clean); } else early.current = clean; };
  const save = () => setSaved(keep(told, shop) ? "yes" : "failed");

  // The microphone belongs to this screen while it is open.
  const ear = useRef<(text: string, heard: string) => void>(() => {});
  useEffect(() => { ear.current = (text, heard) => {
    const choice = yesNo(text) ?? yesNo(heard);
    if (phase === "plan") { if (choice === "yes") void start(); else if (choice === "no" || isStop(text)) close(); return; }
    if (phase === "over") { if (way === "real" && saved === "no") { if (choice === "yes") save(); else if (choice === "no") setSaved("left"); } return; }
    if (way === "show") { if (isStop(text) || isStop(heard)) { stop(); setPhase("plan"); } return; }
    answer(text);
  }; });
  useEffect(() => { borrow((text, heard) => ear.current(text, heard)); return () => borrow(null); }, [borrow]);

  const low = cheapest(told);
  const last = said.at(-1);
  const steps = [t("Kaam samjha"), t(way === "real" ? "Phone aapne lagaya" : "Phone laga"), t("Baat hui"), t("Jawab mila")];
  const step = phase === "ring" ? 1 : phase === "talk" ? (now && (now.yes || now.by || now.amount !== null) ? 3 : 2) : 4;

  return (
    <div className="room" ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t("Munshi phone kare")} data-phase={phase}>
      <header className="room-top"><h2>{t(phase === "plan" ? "Munshi kise phone kare?" : phase === "over" ? "Sab baat ho gayi" : KIND[person!.kind])}</h2>
        {phase !== "plan" && <span className="tag-real" data-real={way === "real" || undefined}>{t(way === "real" ? "Asli baat, aapke phone par" : "Demo: asli phone nahi laga")}</span>}
        {phase === "ring" || phase === "talk" ? <button type="button" className="btn hang small" onClick={() => { stop(); setPhase("plan"); }}>{t("Phone kaato")}</button> : <button type="button" className="btn light small" onClick={close}>{t("Band karo")}</button>}</header>

      {phase === "plan" && <div className="room-plan">
        <div>
          {waitingFor.length > 0 && <section className="due-talk"><h3>{t("Inhone aaj tak kaha tha")}</h3><ul>{waitingFor.map((x) => <li key={x.id}><span><b>{x.to}</b><small>{x.about}, {date(x.by!)}</small></span><button type="button" className="btn light small" onClick={() => settleTalk(x.id)}>{t("Ho gaya")}</button></li>)}</ul></section>}
          {!all.length && <p>{t("Abhi kisi ko phone karne ki zaroorat nahi hai.")}</p>}
          {wish && all.length > 0 && !picked.length && <p className="note-dark">{t("Is kaam ke liye abhi koi nahi mila. Neeche se chuniye.")}</p>}
          <ul className="call-list">{[...all].sort((a, b) => Number(choose(all, wish).includes(b.id)) - Number(choose(all, wish).includes(a.id))).map((x) => <li key={x.id} data-on={picked.includes(x.id) || undefined}>
            <label><input type="checkbox" checked={picked.includes(x.id)} onChange={() => setPicked((p) => (p.includes(x.id) ? p.filter((y) => y !== x.id) : [...p, x.id]))} /><i className="face" data-side={x.side} aria-hidden>{first(x.to)}</i><span><b>{x.to}</b><em>{t(KIND[x.kind])}</em><small>{t(x.about)}</small>{x.hold && way === "real" && <small className="hold">{t(x.hold)}</small>}</span></label>
            <a className="link" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Namaste ${x.to}. ${x.ask.show}`)}`}>WhatsApp</a></li>)}</ul>
        </div>
        <div className="call-how">
          <fieldset><legend>{t("Kaise?")}</legend>{WAYS.map(([id, name, about]) => <label key={id}><input type="radio" name="way" checked={way === id} onChange={() => setWay(id)} /><span><b>{t(name)}</b><small>{t(about)}</small></span></label>)}</fieldset>
          <button type="button" className="btn go" disabled={!ready.length || ready.length === blocked.length} onClick={() => void start()}>{t("Haan, phone karo")} ({ready.length - blocked.length})</button>
          <p>{t("Munshi pehle batati hai ki woh AI hai. Paise ya rate par woh kabhi haan nahi karti, faisla aapka hai.")}</p>
          <button type="button" className="link" onClick={onNumber}>{t("Internet wale number se call")}</button>
        </div>
      </div>}

      {phase !== "plan" && <div className="room-live">
        <ol className="call-queue">{queue.map((x, i) => { const r = told.find((y) => y.mission.id === x.id); return <li key={x.id} data-now={phase !== "over" && i === at || undefined} data-result={r?.result}><i className="face" data-side={x.side} aria-hidden>{r ? (r.result === "yes" ? "✓" : "–") : first(x.to)}</i><span><b>{x.to}</b><small>{r ? t(RESULT[r.result]) : i === at ? t(phase === "ring" ? "Ghanti ja rahi hai" : "Baat ho rahi hai") : t(KIND[x.kind])}</small></span></li>; })}</ol>

        {phase !== "over" && person && <section className="call-stage">
          <div className="call-faces" data-turn={turn ?? undefined} data-ring={phase === "ring" || undefined}>
            <div className="who-face" data-me><i className="face big" aria-hidden>मु</i><b>{t("Munshi")}</b></div>
            <div className="wire" aria-hidden>{Array.from({ length: 21 }, (_, i) => <i key={i} style={{ animationDelay: `${(turn === "other" ? 20 - i : i) * 55}ms` }} />)}</div>
            <div className="who-face"><i className="face big" data-side={person.side} aria-hidden>{first(person.to)}</i><b>{person.to}</b></div>
          </div>
          <p className="call-state" role="status">{phase === "ring" ? t("Ghanti ja rahi hai") : turn === "munshi" ? t("Munshi bol rahi hai") : turn === "other" ? `${person.to} ${t("bol rahe hain")}` : turn === "wait" ? (way === "show" ? t("Jawab ka intezaar") : t(way === "real" ? "Unki baat sun rahi hoon" : "Ab aapki baari. Jawab dijiye")) : t("Samajh rahi hoon")}{phase === "talk" && <span>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>}</p>
          <ol className="call-log" ref={log} aria-live="polite">{said.map((s, i) => <li key={i} data-who={s.who} data-last={s === last || undefined}>{s.line ? show(s.line) : s.text}</li>)}</ol>
          {way !== "show" && phase === "talk" && <div className="call-reply">
            {way === "you" && turn === "wait" && now && <ul>{samples(person, now, at).map((x) => <li key={x}><button type="button" onClick={() => answer(x)}>{x}</button></li>)}</ul>}
            <div><button type="button" className="btn light small" onClick={() => void m.toggle()} aria-pressed={m.on}>{t(m.on ? "Mic khula hai" : "Mic kholo")}</button>
              <form onSubmit={(e) => { e.preventDefault(); answer(typed); }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={200} aria-label={t("Unka jawab")} placeholder={t("Unka jawab")} /><button className="btn light small" disabled={!typed.trim()}>{t("Bhejo")}</button></form></div>
            {m.message && <p role="alert">{t(m.message)}</p>}
          </div>}
        </section>}

        {phase === "over" && <section className="call-end">
          {low && <p className="call-best"><span>{t("Sabse kam rate")}{way !== "real" && ` (${t("namoona")})`}</span><b>{low.to}, {rs(low.amount)}</b></p>}
          <table><thead><tr><th>{t("Kaun")}</th><th>{t("Jawab")}</th><th>{t("Kya bataya")}</th></tr></thead><tbody>{told.map((x) => <tr key={x.mission.id} data-result={x.result}><th scope="row">{x.mission.to}<small>{t(KIND[x.mission.kind])}</small></th><td>{t(RESULT[x.result])}</td><td>{x.result !== "yes" ? "–" : x.state.amount !== null ? rs(x.state.amount) : x.state.by ? date(x.state.by) : t("Haan")}<small>“{x.words}”</small></td></tr>)}</tbody></table>
          {way === "real" ? <div className="acts">{saved === "no" ? <><button type="button" className="btn go" onClick={save}>{t("Haan, bahi mein likh do")}</button><button type="button" className="btn light" onClick={() => setSaved("left")}>{t("Nahi")}</button></> : <p role="status">{t(saved === "yes" ? "Likh diya. Tareekh aane par Munshi yaad dilayegi." : saved === "left" ? "Theek hai, nahi likha." : "Phone mein jagah nahi hai, nahi likha.")}</p>}</div>
            : <p>{t("Yeh demo tha. Kisi ko phone nahi gaya aur bahi mein kuch nahi likha.")}</p>}
          <button type="button" className="btn light" onClick={() => setPhase("plan")}>{t("Aur phone karo")}</button>
        </section>}

        {phase !== "over" && person && <aside className="call-facts">
          <ol>{steps.map((s, i) => <li key={s} data-done={i < step || undefined} data-now={i === step || undefined}>{s}</li>)}</ol>
          <h3>{t("Munshi ne kya likha")}</h3>
          <dl><div><dt>{t("Kaam")}</dt><dd>{t(person.about) || t(KIND[person.kind])}</dd></div>
            <div data-got={now?.yes || undefined}><dt>{t("Jawab")}</dt><dd>{now?.yes ? t("Haan") : "–"}</dd></div>
            {NEED[person.kind].includes("when") && <div data-got={!!now?.by || undefined}><dt>{t("Kab")}</dt><dd>{now?.by ? date(now.by) : "–"}</dd></div>}
            {NEED[person.kind].includes("amount") && <div data-got={now?.amount != null || undefined}><dt>{t("Rate")}</dt><dd>{now?.amount != null ? rs(now.amount) : "–"}</dd></div>}</dl>
        </aside>}
      </div>}
    </div>
  );
}

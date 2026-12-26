"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useHost } from "@/components/munshi/Host";
import { HINTS } from "@/lib/agent/screens";
import { TILE } from "@/lib/agent/tiles";
import type { Mode } from "@/components/munshi/useMunshi";
import { EarsOffer } from "@/components/app/PhoneEars";
import { Turned } from "@/components/app/Turned";
import { useLang } from "@/lib/i18n/local";
import { heardHere, onEarState } from "@/lib/speech/device";

const SAYS: Record<Mode, string> = { asleep: "Dabaiye, phir bolte rahiye", waiting: "Sun rahi hoon", listening: "Haan, boliye", thinking: "Dekh rahi hoon", speaking: "Bol rahi hoon. Beech mein tok sakte hain" };

/** Five bars that move with the real loudness of the voice. */
function Bars({ mode }: { mode: Mode }) {
  const { m } = useHost();
  const box = useRef<HTMLSpanElement>(null);
  const { level } = m;
  useEffect(() => {
    if (mode === "asleep") return;
    let frame = 0;
    const draw = (time: number) => {
      const t = time / 1000;
      const loud = mode === "listening" || mode === "waiting" ? (level.current ?? 0) : mode === "speaking" ? 0.35 + 0.35 * Math.abs(Math.sin(t * 6)) : 0.2;
      box.current?.querySelectorAll("i").forEach((el, i) => { el.style.transform = `scaleY(${0.18 + Math.min(1, loud * (0.7 + 0.5 * Math.abs(Math.sin(t * 5 + i * 1.3))))})`; });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [mode, level]);
  return <span className="dock-bars" ref={box} aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</span>;
}

/** Munshi on every screen: what she heard, what she says, and where she is in a reading. On her own page it shows only a reading. */
export default function Dock({ path, inside }: { path: string; inside?: boolean }) {
  const own = useSyncExternalStore(onEarState, heardHere, () => false);
  const { m, open } = useHost();
  const { t, show } = useLang();
  const [typed, setTyped] = useState<string | null>(null);
  const screen = path.slice(1);
  const home = screen === "aaj";
  const { tour, round, talk, pending, mode } = m;
  // Her own page and the delivery page already have a large microphone.
  // An open tile carries its own bar.
  if ((home && !inside && (!tour || open)) || (screen === "dukaan" && !tour && !talk && !pending)) return null;
  // The result already stands in large letters on the delivery page.
  if (screen === "dukaan" && !tour && !pending && /^(रुकिए|सब सही)/.test(talk?.reply.say.hi ?? "")) return null;
  const say = tour ? tour.stops[tour.at].say : talk?.reply.say ?? null;
  return (
    <aside className="dock" data-side={screen === "bahi" || screen === "dukaan" || undefined} data-mode={mode} data-inside={inside || undefined} aria-label="Munshi">
      <button type="button" className="dock-mic" onClick={() => void m.toggle()} aria-pressed={m.on} aria-label={t(m.on ? "Mic band karo" : "Munshi ko jagao")}><Bars mode={mode} /></button>
      <div className="dock-words">
        <small role="status">{m.message ? t(m.message) : m.passed && mode === "waiting" ? t("Suna, par mujhse nahi kaha") : t(m.sound === "missing" && mode !== "listening" && mode !== "thinking" ? "Awaaz nahi mili. Yahan padhiye" : mode === "speaking" && m.sound === "coming" ? "Awaaz la rahi hoon" : SAYS[mode])}{talk?.q && !tour && <>. “{talk.q}”</>}{own && talk?.q && !tour && <b className="own-ear">{t("Phone ne khud suna")}</b>}</small>
        <EarsOffer />
        <Turned />
        {say && <p aria-live="polite">{show(say)}</p>}
        {(!say || (inside && !pending && !tour)) && <ul className="dock-try">{((inside && open && TILE[open]?.try) || (HINTS[screen] ?? HINTS.aaj)).map((q) => <li key={q}><button type="button" onClick={() => void m.hear(q, t(q))}>{t(q)}</button></li>)}</ul>}
        {pending && <div className="acts"><button type="button" className="btn main small" onClick={() => m.settle(true, t("Haan"))}>{t("Haan, likh do")}</button><button type="button" className="btn light small" onClick={() => m.settle(false, t("Nahi"))}>{t("Nahi")}</button></div>}
        {!pending && !tour && m.canUndo && <button type="button" className="link" onClick={() => m.revert(t("Wapas lo"))}>{t("Wapas lo")}</button>}
        {tour && tour.stops.length > 1 && <div className="dock-tour"><ol aria-label={`${tour.at + 1} / ${tour.stops.length}`}>{tour.stops.map((_, i) => <li key={i} data-on={i <= tour.at || undefined} />)}</ol><button type="button" className="link" onClick={() => m.hop(-1)} disabled={!tour.at}>{t("Pichhla")}</button><button type="button" className="link" onClick={() => m.hop(1)}>{t("Agla")}</button><button type="button" className="link" onClick={m.endTour}>{t("Ruko")}</button></div>}
        {round && <div className="dock-tour"><ol aria-label={`${round.at + 1} / ${round.list.length}`}>{round.list.map((x, i) => <li key={x.productId} data-on={i <= round.at || undefined} />)}</ol><span>{round.at + 1} / {round.list.length}</span></div>}
      </div>
      {typed !== null && <form onSubmit={(e) => { e.preventDefault(); const q = typed.trim(); if (q && mode !== "thinking") { void m.hear(q); setTyped(""); } }}><input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} placeholder={t("Likhkar poochhiye")} aria-label={t("Likhkar poochhiye")} /><button className="btn light small">{t("Poochho")}</button></form>}
      {/* A noisy shop, or a phone with no microphone, can still do everything. */}
      {screen !== "bahi" && screen !== "dukaan" && (!home || inside) && <button type="button" className="dock-type" aria-expanded={typed !== null} aria-label={t("Likhkar poochhiye")} onClick={() => setTyped((x) => (x === null ? "" : null))}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><rect x="2.5" y="6" width="19" height="12" rx="2.5" /><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14.5h8" /></svg></button>}
      {!tour && !pending && talk && <button type="button" className="dock-x" onClick={m.forget} aria-label={t("Band karo")}>×</button>}
    </aside>
  );
}

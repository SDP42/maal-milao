"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { shopCode, shopKey } from "@/lib/shop/feedback";
import { CHAPTERS, SEATS } from "@/lib/story/chapters";
import { sampleSlip } from "@/lib/story/sample";
import { back, begin, connect, findAll, leave, next, OFF, onStory, pause, quieten, storyNow } from "./engine";

/** The light: everything but one part of the page goes darker. It keeps to that part while the page moves. */
function Light({ on }: { on: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const el = findAll(on)[0], b = box.current;
      if (b) {
        b.toggleAttribute("data-lit", !!el);
        if (el) { const r = el.getBoundingClientRect(), top = Math.max(r.top - 10, 64); Object.assign(b.style, { left: `${r.left - 10}px`, top: `${top}px`, width: `${r.width + 20}px`, height: `${Math.max(0, r.bottom + 10 - top)}px` }); }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return <div className="tale-light" ref={box} aria-hidden />;
}

const ICON = { back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", pause: "M8 5v14M16 5v14", play: "M8 5l11 7-11 7z", sound: "M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 010 6", mute: "M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6", close: "M6 6l12 12M18 6L6 18" };
const Icon = ({ of }: { of: keyof typeof ICON }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICON[of]} /></svg>;

/** Story mode sits above every page, so it can walk through the real app. */
export default function Player() {
  const { on, tongue, paused, quiet } = useSyncExternalStore(onStory, storyNow, () => OFF);
  const router = useRouter();
  useEffect(() => connect((path) => router.push(path), async () => {
    const key = shopKey();
    const [slip, count, customer] = await Promise.all([shopCode(key, "slip"), shopCode(key, "count"), shopCode(key)]);
    return { parchi: `/parchi/${slip}#${sampleSlip()}`, gino: `/gino/${count}`, bolo: `/bolo/${customer}` };
  }), [router]);
  const live = !!on;
  useEffect(() => {
    if (!live) return;
    document.body.setAttribute("data-tale", "");
    const key = (e: KeyboardEvent) => {
      const what = { ArrowRight: next, ArrowLeft: back, Escape: () => leave(), " ": () => pause(!storyNow().paused) }[e.key];
      if (what && !(e.key === " " && (e.target as HTMLElement).closest?.("button, a"))) { e.preventDefault(); e.stopPropagation(); what(); }
    };
    const away = () => { if (document.hidden) pause(true); };
    addEventListener("keydown", key, true); document.addEventListener("visibilitychange", away);
    return () => { document.body.removeAttribute("data-tale"); removeEventListener("keydown", key, true); document.removeEventListener("visibilitychange", away); };
  }, [live]);
  if (!on) return null;
  const chapter = CHAPTERS[on.chapter], beat = chapter.beats[on.beat];
  const en = tongue === "en";
  return (
    <>
      {on.spot && !on.shut && <Light on={on.spot} />}
      {on.hand && <span className="tale-hand" data-down={on.hand.down || undefined} style={{ translate: `${on.hand.x}px ${on.hand.y}px` }} aria-hidden />}
      <div className="tale-shutter" data-up={!on.shut || undefined} aria-hidden={!on.shut}>
        <div key={chapter.id}><small>{en ? `Chapter ${on.chapter + 1}` : `अध्याय ${on.chapter + 1}`}</small><strong>{chapter.title[tongue]}</strong><p>{chapter.line[tongue]}</p></div>
      </div>
      <section className="tale" aria-label={en ? "Story" : "कहानी"} lang={tongue}>
        <ol>{CHAPTERS.map((c, i) => <li key={c.id}><button type="button" onClick={() => begin(i)} aria-label={`${i + 1}. ${c.title[tongue]}`} aria-current={i === on.chapter ? "step" : undefined}>
          <i><i style={{ transform: `scaleX(${i < on.chapter ? 1 : i > on.chapter ? 0 : (on.beat + (on.shut ? 0 : 1)) / c.beats.length})` }} /></i><span>{c.title[tongue]}</span></button></li>)}</ol>
        <div className="tale-row">
          <div className="tale-words" aria-live="polite">
            {beat.seat && !on.shut && <small>{SEATS[beat.seat][tongue]}</small>}
            {on.spoken ? <p className="tale-said" lang="hi">“{on.spoken}”</p> : <p>{on.words}</p>}
            {beat.note && on.words && <em>{beat.note[tongue]}</em>}
          </div>
          <div className="tale-keys">
            <button type="button" onClick={back} aria-label={en ? "Back" : "पीछे"}><Icon of="back" /></button>
            <button type="button" className="big" onClick={() => pause(!paused)} aria-label={paused ? (en ? "Play" : "चलाओ") : en ? "Pause" : "रोको"}><Icon of={paused ? "play" : "pause"} /></button>
            <button type="button" onClick={next} aria-label={en ? "Next" : "आगे"}><Icon of="next" /></button>
            <button type="button" onClick={() => quieten(!quiet)} aria-label={quiet ? (en ? "Sound on" : "आवाज़ चालू") : en ? "Sound off" : "आवाज़ बंद"}><Icon of={quiet ? "mute" : "sound"} /></button>
            <button type="button" onClick={() => leave()} aria-label={en ? "Leave the story" : "कहानी छोड़ो"}><Icon of="close" /></button>
          </div>
        </div>
      </section>
    </>
  );
}

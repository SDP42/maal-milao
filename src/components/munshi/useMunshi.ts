"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import { listenFull } from "@/components/voice/listen";
import { useEars } from "@/components/voice/useEars";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { perform } from "@/lib/agent/act";
import { helpers } from "@/lib/agent/client";
import { ask, type Turn } from "@/lib/agent/run";
import { isBye, isCalled, isUndo, withoutName, yesNo } from "@/lib/agent/talk";
import type { Shop } from "@/lib/agent/tools";
import type { Action, Reply } from "@/lib/agent/types";
import type { Line } from "@/lib/speech/lines";

export type Mode = "asleep" | "waiting" | "listening" | "thinking" | "speaking";
export interface Talk { q: string; reply: Reply }
type Write = Exclude<Action, { do: "open" }>;
/** After an answer it keeps listening this long without needing its name. */
const OPEN_MS = 20_000;
const DONE: Line = { hi: "लिख दिया।", show: "Likh diya." };
const LEFT: Line = { hi: "ठीक है, नहीं लिखा।", show: "Theek hai, nahi likha." };
const BACK: Line = { hi: "वापस ले लिया।", show: "Wapas le liya." };
const NOTHING: Line = { hi: "वापस लेने को कुछ नहीं है।", show: "Wapas lene ko kuch nahi hai." };
const REFUSED: Line = { hi: "फ़ोन में जगह नहीं है, नहीं लिखा।", show: "Phone mein jagah nahi hai, nahi likha." };
const plain = (say: Line): Reply => ({ say, sources: [], panel: null, lit: null, action: null, trail: [], grounded: true });

export function useMunshi({ shop, greeting, onOpen }: { shop: Shop; greeting: Line | null; onOpen: (panel: Extract<Action, { do: "open" }>["panel"]) => void }) {
  const { voice, lang } = usePrefs();
  const { speaking, say, quiet } = useSpeaker(voice === "silent");
  const [talk, setTalk] = useState<Talk | null>(null);
  const [pending, setPending] = useState<Write | null>(null);
  const [takeBack, setTakeBack] = useState<(() => boolean) | null>(null);
  const [busy, setBusy] = useState(false);
  const [talking, setTalking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  /** The words of someone else in the shop, shown as heard but not answered. */
  const [passed, setPassed] = useState(false);
  const past = useRef<Turn[]>([]);
  const openUntil = useRef(0);
  const working = useRef(false);
  const state = useRef({ shop, pending, takeBack, onOpen, lang });
  useEffect(() => { state.current = { shop, pending, takeBack, onOpen, lang }; });

  const answer = useCallback((q: string, reply: Reply) => {
    setTalk({ q, reply });
    openUntil.current = Date.now() + OPEN_MS;
    void say(reply.say).then(() => { openUntil.current = Math.max(openUntil.current, Date.now() + OPEN_MS); });
  }, [say]);

  const settle = useCallback((yes: boolean, q: string) => {
    const action = state.current.pending;
    setPending(null);
    if (!action) return;
    if (!yes) return answer(q, plain(LEFT));
    const back = perform(action);
    if (!back) return answer(q, plain(REFUSED));
    setTakeBack(() => back);
    const panel = action.do === "note_expiry" ? "expiry" : action.do === "sell" ? "sales" : action.do === "credit" ? "khata" : "stock";
    answer(q, { ...plain(DONE), panel, lit: action.do === "sell" ? action.lines[0].productId : action.do === "credit" ? null : action.productId });
  }, [answer]);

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
      if (isUndo(text) || isUndo(heard)) return revert(heard);
      const question = withoutName(text) || text;
      const reply = await ask(question, past.current, now.shop, helpers, now.lang);
      if (!reply) { setPassed(true); return; }
      const { action } = reply;
      setPending(action && action.do !== "open" ? action : null);
      past.current = [...past.current, { q: question, a: reply.say.show }].slice(-3);
      answer(heard, reply);
      if (action?.do === "open") now.onOpen(action.panel);
    } finally { working.current = false; setBusy(false); }
  }, [answer, revert, settle]);

  const stopRef = useRef<() => void>(() => {});
  const onClip = useCallback(async (clip: Blob) => {
    setTalking(false);
    if (working.current) return;
    const open = Date.now() < openUntil.current || !!state.current.pending;
    if (open) setBusy(true);
    try {
      const { text, heard } = await listenFull(clip, state.current.lang);
      if (isBye(text) || isBye(heard)) return stopRef.current();
      if (!open && !isCalled(text, heard)) return setPassed(true);
      setBusy(false);
      await hear(text, heard);
    } catch (e) { if (open) setMessage(e instanceof Error ? e.message : "Phir se boliye."); } finally { if (!working.current) setBusy(false); }
  }, [hear]);
  // Talking over it always wins.
  const onTalk = useCallback(() => { quiet(); setTalking(true); }, [quiet]);
  const { on, start, stop, level } = useEars({ onClip: (c) => void onClip(c), onTalk, onError: setMessage, loudOnly: speaking });
  useEffect(() => { stopRef.current = () => { quiet(); stop(); }; }, [quiet, stop]);

  const toggle = useCallback(async () => {
    if (on) { quiet(); return stop(); }
    setMessage(null);
    openUntil.current = Date.now() + OPEN_MS;
    await start();
    if (greeting && !talk) answer("", plain(greeting));
  }, [on, quiet, stop, start, greeting, talk, answer]);

  /** Reads out a phone script. The Latin-script text goes to the Hindi voice as it is. */
  const rehearse = useCallback((text: string) => void say({ hi: text, show: text }), [say]);

  const speak = useCallback((line: Line) => void say(line), [say]);

  const mode: Mode = busy ? "thinking" : speaking ? "speaking" : !on ? "asleep" : talking ? "listening" : "waiting";
  return { mode, on, level, talk, pending, canUndo: !!takeBack, message, passed, toggle, hear, settle, revert, rehearse, speak };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prefsNow } from "@/components/app/prefs";
import { canSpeak } from "@/lib/i18n/langs";
import { dictFor } from "@/lib/i18n/local";
import { inLanguage } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { rehearsing } from "@/lib/story/rehearse";
import { during, isMuted, munshiClip, stop } from "@/lib/story/sound";

/** The phone's own voice, for when our voice service cannot be reached. Only if it has this language. */
async function phoneVoice(text: string, lang: string, still: () => boolean): Promise<boolean> {
  const synth = globalThis.speechSynthesis;
  if (!synth) return false;
  // Some browsers name their voices only a moment after they are first asked.
  if (!synth.getVoices().length) await new Promise<void>((done) => { const t = setTimeout(done, 1000); synth.addEventListener("voiceschanged", () => { clearTimeout(t); done(); }, { once: true }); });
  const short = lang === "od-IN" ? "or" : lang.slice(0, lang.indexOf("-"));
  const voice = synth.getVoices().find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === short);
  if (!voice || !still()) return false;
  return new Promise((done) => {
    const said = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang });
    said.onend = () => done(true);
    said.onerror = () => done(false);
    speechSynthesis.speak(said);
  });
}

/** Until when to leave our voice service alone after it failed, so replies are not kept waiting. */
let restUntil = 0;

/** Speaks one line at a time, in the owner's language. A new line, or `quiet`, cuts off the last one. */
export function useSpeaker(silent = false) {
  const [speaking, setSpeaking] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const finish = useRef<() => void>(() => {});

  const quiet = useCallback(() => {
    turn.current++;
    audio.current?.pause();
    globalThis.speechSynthesis?.cancel();
    if (rehearsing()) stop();
    audio.current = null;
    setSpeaking(false);
    finish.current();
  }, []);
  useEffect(() => () => { turn.current++; audio.current?.pause(); }, []);

  /** Resolves when the sentence has ended or was cut off. True means it was heard to the end. */
  const say = useCallback(async (line: Line): Promise<boolean> => {
    // Read now, not at the last draw: the app may just have turned to the language it heard.
    const { lang } = prefsNow();
    if (silent) return false;
    quiet();
    const mine = turn.current;
    setSpeaking(true);
    if (rehearsing()) {
      const still = () => mine === turn.current && rehearsing();
      const heard = await during(munshiClip(line.hi) ?? (isMuted() ? new Promise<boolean>((r) => setTimeout(() => r(false), 2500)) : phoneVoice(line.hi, "hi-IN", still)));
      if (mine === turn.current) setSpeaking(false);
      return heard;
    }
    let text = line.hi;
    let tongue = "hi-IN";
    try {
      const other = lang !== "hinglish" && lang !== "hi-IN" ? inLanguage(line, lang, await dictFor(lang)) : null;
      if (other) { text = other; tongue = lang; }
      if (!canSpeak(lang)) {
        // Only the phone may know this language. Otherwise it stays on screen, not read out in the wrong one.
        const heard = !!other && mine === turn.current && await phoneVoice(text, tongue, () => mine === turn.current);
        if (mine === turn.current) setSpeaking(false);
        return heard;
      }
      if (Date.now() < restUntil) throw new Error();
      const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: tongue }), signal: AbortSignal.timeout(7000) });
      if (!reply.ok) { if (reply.status === 503) restUntil = Date.now() + 300_000; throw new Error(); }
      const url = URL.createObjectURL(await reply.blob());
      if (mine !== turn.current) { URL.revokeObjectURL(url); return false; }
      const player = new Audio(url);
      audio.current = player;
      let heard = false;
      const over = new Promise<void>((done) => {
        finish.current = done;
        player.onended = () => { heard = true; done(); };
        player.onerror = () => done();
      });
      await player.play();
      await over;
      URL.revokeObjectURL(url);
      if (mine === turn.current) setSpeaking(false);
      return heard;
    } catch {
      const heard = mine === turn.current && await phoneVoice(text, tongue, () => mine === turn.current);
      if (mine === turn.current) setSpeaking(false);
      return heard;
    }
  }, [quiet, silent]);

  return { speaking, say, quiet };
}

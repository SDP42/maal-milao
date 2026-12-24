"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import { canSpeak } from "@/lib/i18n/langs";
import { dictFor } from "@/lib/i18n/local";
import { inLanguage } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";

/** The phone's own voice, for when our voice service cannot be reached. Only if it has this language. */
function phoneVoice(text: string, lang: string): Promise<boolean> {
  const voice = globalThis.speechSynthesis?.getVoices().find((v) => v.lang.replace("_", "-").startsWith(lang.slice(0, lang.indexOf("-"))));
  if (!voice) return Promise.resolve(false);
  return new Promise((done) => {
    const said = Object.assign(new SpeechSynthesisUtterance(text), { voice, lang: voice.lang });
    said.onend = () => done(true);
    said.onerror = () => done(false);
    speechSynthesis.speak(said);
  });
}

/** Speaks one line at a time, in the owner's language. A new line, or `quiet`, cuts off the last one. */
export function useSpeaker(silent = false) {
  const { lang } = usePrefs();
  const [speaking, setSpeaking] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const finish = useRef<() => void>(() => {});

  const quiet = useCallback(() => {
    turn.current++;
    audio.current?.pause();
    globalThis.speechSynthesis?.cancel();
    audio.current = null;
    setSpeaking(false);
    finish.current();
  }, []);
  useEffect(() => () => { turn.current++; audio.current?.pause(); }, []);

  /** Resolves when the sentence has ended or was cut off. True means it was heard to the end. */
  const say = useCallback(async (line: Line): Promise<boolean> => {
    // A language our voice cannot speak stays on screen, not read out in the wrong language.
    if (silent || !canSpeak(lang)) return false;
    quiet();
    const mine = turn.current;
    setSpeaking(true);
    let text = line.hi;
    let tongue = "hi-IN";
    try {
      const other = lang !== "hinglish" && lang !== "hi-IN" ? inLanguage(line, lang, await dictFor(lang)) : null;
      if (other) { text = other; tongue = lang; }
      const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: tongue }), signal: AbortSignal.timeout(7000) });
      if (!reply.ok) throw new Error();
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
      const heard = mine === turn.current && await phoneVoice(text, tongue);
      if (mine === turn.current) setSpeaking(false);
      return heard;
    }
  }, [quiet, silent, lang]);

  return { speaking, say, quiet };
}

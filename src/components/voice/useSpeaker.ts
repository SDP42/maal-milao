"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePrefs } from "@/components/app/prefs";
import { canSpeak } from "@/lib/i18n/langs";
import { dictFor } from "@/lib/i18n/local";
import { inLanguage } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";

/** Speaks one line at a time, in the owner's language. A new line, or `quiet`, cuts off the last one. */
export function useSpeaker(silent = false) {
  const { lang } = usePrefs();
  const [speaking, setSpeaking] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);

  const quiet = useCallback(() => {
    turn.current++;
    audio.current?.pause();
    audio.current = null;
    setSpeaking(false);
  }, []);
  useEffect(() => () => { turn.current++; audio.current?.pause(); }, []);

  const say = useCallback(async (line: Line) => {
    // A language our voice cannot speak stays on screen, not read out in the wrong language.
    if (silent || !canSpeak(lang)) return;
    quiet();
    const mine = turn.current;
    setSpeaking(true);
    try {
      const other = lang !== "hinglish" && lang !== "hi-IN" ? inLanguage(line, lang, await dictFor(lang)) : null;
      const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(other ? { text: other, lang } : { text: line.hi, lang: "hi-IN" }) });
      if (!reply.ok) throw new Error();
      const url = URL.createObjectURL(await reply.blob());
      if (mine !== turn.current) return URL.revokeObjectURL(url);
      const player = new Audio(url);
      audio.current = player;
      player.onended = player.onerror = () => { URL.revokeObjectURL(url); if (mine === turn.current) setSpeaking(false); };
      await player.play();
    } catch {
      if (mine === turn.current) setSpeaking(false);
    }
  }, [quiet, silent, lang]);

  return { speaking, say, quiet };
}

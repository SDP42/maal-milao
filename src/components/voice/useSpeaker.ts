"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Line } from "@/lib/speech/lines";

/** Speaks one line at a time. A new line, or `quiet`, cuts off the last one. */
export function useSpeaker(silent = false) {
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
    if (silent) return;
    quiet();
    const mine = turn.current;
    setSpeaking(true);
    try {
      const reply = await fetch("/api/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line.hi }) });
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
  }, [quiet, silent]);

  return { speaking, say, quiet };
}

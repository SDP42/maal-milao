"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Ears, resample, wav } from "@/lib/speech/vad";

const WORKLET = `registerProcessor("tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(2048); this.n = 0; }
  process(inputs) { const c = inputs[0][0]; if (c) for (const v of c) { this.b[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.b.slice()); this.n = 0; } } return true; }
});`;
/** Stops on its own after this long without a word. */
const REST_MS = 4 * 60_000;
/** A room still rings for a moment after our own voice ends. */
const TAIL_MS = 350;

/** Stays open and hands over one clip per sentence. Sound is sent only after a sentence ends. */
export function useEars({ onClip, onTalk, onLost, onError, speaking }: { onClip: (clip: Blob) => void; onTalk: () => void; /** Someone had begun, but our own voice started before they ended. */ onLost: () => void; onError: (m: string) => void; /** True while our own voice plays. The microphone hears it too, so nothing is listened to until it ends. */ speaking: () => boolean }) {
  const [on, setOn] = useState(false);
  const level = useRef(0);
  const close = useRef<(() => void) | null>(null);
  const opening = useRef(false);
  const now = useRef({ onClip, onTalk, onLost, onError, speaking });
  useEffect(() => { now.current = { onClip, onTalk, onLost, onError, speaking }; });
  const stop = useCallback(() => { close.current?.(); close.current = null; level.current = 0; setOn(false); }, []);
  useEffect(() => () => { close.current?.(); close.current = null; }, []);

  const start = useCallback(async () => {
    if (close.current || opening.current) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") return now.current.onError("Is phone par mic nahi chala. Neeche likhiye.");
    opening.current = true;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const context = new AudioContext();
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
      await context.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const tap = new AudioWorkletNode(context, "tap");
      context.createMediaStreamSource(stream).connect(tap);
      const ears = new Ears();
      let last = Date.now(), spoke = 0;
      tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
        const before = ears.talking;
        if (now.current.speaking()) last = spoke = Date.now();
        const deaf = Date.now() - spoke < TAIL_MS;
        const clip = ears.push(resample(e.data, context.sampleRate), deaf);
        if (before && deaf) now.current.onLost();
        level.current = ears.level;
        if (!before && ears.talking) { last = Date.now(); now.current.onTalk(); }
        if (clip) { last = Date.now(); now.current.onClip(wav(clip)); }
        if (Date.now() - last > REST_MS) stop();
      };
      const live = stream;
      close.current = () => { tap.port.onmessage = null; live.getTracks().forEach((t) => t.stop()); void context.close().catch(() => {}); };
      setOn(true);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      now.current.onError("Mic ki permission chahiye. Ya neeche likhiye.");
    } finally { opening.current = false; }
  }, [stop]);
  return { on, start, stop, level };
}

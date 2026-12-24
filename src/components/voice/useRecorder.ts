"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const LONGEST_MS = 28_000;

/** Records one short clip and reports loudness, so the orb moves with the real voice. */
export function useRecorder(onClip: (clip: Blob) => void, onError: (message: string) => void) {
  const [recording, setRecording] = useState(false);
  const level = useRef(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const starting = useRef(false);
  const cleanup = useRef<() => void>(() => {});
  const handlers = useRef({ onClip, onError });
  useEffect(() => { handlers.current = { onClip, onError }; });
  useEffect(() => () => cleanup.current(), []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  const start = useCallback(async () => {
    if (starting.current || recorder.current?.state === "recording") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      handlers.current.onError("Is phone par mic nahi chala. Neeche type kijiye.");
      return;
    }
    starting.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      const context = new AudioContext();
      const meter = context.createAnalyser();
      meter.fftSize = 512;
      context.createMediaStreamSource(stream).connect(meter);
      const data = new Uint8Array(meter.fftSize);
      let frame = 0;
      const measure = () => {
        meter.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += ((v - 128) / 128) ** 2;
        level.current = level.current * 0.7 + Math.min(1, Math.sqrt(sum / data.length) * 5) * 0.3;
        frame = requestAnimationFrame(measure);
      };
      measure();

      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t));
      const active = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      const timer = window.setTimeout(() => active.state === "recording" && active.stop(), LONGEST_MS);
      const release = () => {
        clearTimeout(timer);
        cancelAnimationFrame(frame);
        stream.getTracks().forEach((t) => t.stop());
        void context.close().catch(() => {});
        level.current = 0;
      };
      cleanup.current = () => { active.onstop = null; release(); };
      active.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      active.onstop = () => {
        release();
        cleanup.current = () => {};
        setRecording(false);
        handlers.current.onClip(new Blob(chunks, { type: active.mimeType || "audio/webm" }));
      };
      recorder.current = active;
      active.start();
      setRecording(true);
    } catch {
      handlers.current.onError("Mic ki permission chahiye. Ya neeche type kijiye.");
    } finally {
      starting.current = false;
    }
  }, []);

  return { recording, start, stop, level };
}

"use client";

import { useEffect, useRef, type RefObject } from "react";

export type OrbState = "idle" | "listening" | "thinking" | "speaking";

const NAMES: Record<OrbState, string> = { idle: "Dabaiye aur boliye", listening: "Sun rahi hoon. Ho jaye toh dabaiye", thinking: "Samajh rahi hoon", speaking: "Bol rahi hoon" };

/** The voice, drawn as a hand-painted sign roundel whose petals follow loudness. */
export default function Orb({ state, level, onPress, label }: { state: OrbState; level: RefObject<number>; onPress: () => void; label?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const size = 220;
    const ratio = Math.min(2, devicePixelRatio);
    c.width = c.height = size * ratio;
    g.scale(ratio, ratio);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let turn = 0;
    let soft = 0;
    const draw = (time: number) => {
      const t = time / 1000;
      const want = state === "listening" ? level.current ?? 0 : state === "speaking" ? 0.3 + 0.25 * Math.sin(t * 9) * Math.sin(t * 3.7) : state === "thinking" ? 0.16 : 0.05 + 0.03 * Math.sin(t * 1.8);
      soft += (want - soft) * 0.18;
      turn += state === "thinking" ? 0.035 : 0.004;
      g.clearRect(0, 0, size, size);
      g.save();
      g.translate(size / 2, size / 2);
      const rings: [number, number, string][] = [[24, 70, "#e6286a"], [18, 60, "#ffc21a"], [12, 50, "#fff8e7"]];
      rings.forEach(([petals, radius, colour], ring) => {
        g.save();
        g.rotate(turn * (ring % 2 ? -1 : 1));
        g.fillStyle = colour;
        g.beginPath();
        for (let i = 0; i <= 240; i++) {
          const a = (i / 240) * Math.PI * 2;
          const wave = 0.5 + 0.5 * Math.cos(a * petals);
          const voice = 0.65 + 0.35 * Math.sin(a * 3 + t * 5 + ring);
          const r = radius + wave * (5 + soft * 42 * voice);
          g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        g.fill();
        g.restore();
      });
      g.fillStyle = "#1b1420";
      g.beginPath(); g.arc(0, 0, 43, 0, 7); g.fill();
      g.strokeStyle = g.fillStyle = "#fff8e7";
      g.lineWidth = 5; g.lineCap = "round";
      if (state === "listening") { g.beginPath(); g.roundRect(-12, -12, 24, 24, 5); g.fill(); }
      else if (state === "idle") {
        g.beginPath(); g.roundRect(-8, -22, 16, 27, 8); g.fill();
        g.beginPath(); g.arc(0, -3, 16, 0.15, Math.PI - 0.15); g.moveTo(0, 13); g.lineTo(0, 21); g.stroke();
      } else for (let i = -2; i <= 2; i++) {
        const h = 6 + 13 * Math.abs(Math.sin(t * 6 + i * 0.8));
        g.beginPath(); g.moveTo(i * 9, -h); g.lineTo(i * 9, h); g.stroke();
      }
      g.restore();
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [state, level]);
  return (
    <button type="button" className={`orb orb-${state}`} onClick={onPress} disabled={state === "thinking"} aria-pressed={state === "listening"}>
      <canvas ref={canvas} aria-hidden />
      <span aria-live="polite">{state === "idle" ? label ?? NAMES.idle : NAMES[state]}</span>
    </button>
  );
}

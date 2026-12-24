"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { StepState } from "@/lib/agent/jobs";
import type { Mode } from "./useMunshi";

const TICKS = 132;

/**
 * The voice. The ring is a clock of sound: each tick is one moment, and what was just said
 * travels round it. Asleep, it is a plain circle. During an automation an outer band shows one part per step.
 */
export default function Halo({ mode, level, onPress, label, steps }: { steps: StepState[] | null; mode: Mode; level: RefObject<number>; onPress: () => void; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(mode);
  const parts = useRef(steps);
  useEffect(() => { now.current = mode; parts.current = steps; }, [mode, steps]);
  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!c || !g) return;
    const size = 340;
    const ratio = Math.min(2, devicePixelRatio);
    c.width = c.height = size * ratio;
    g.scale(ratio, ratio);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ring = new Float32Array(TICKS);
    let head = 0;
    let wake = 0;
    let frame = 0;
    let before = 0;
    const draw = (time: number) => {
      const t = time / 1000;
      const m = now.current;
      wake += ((m === "asleep" ? 0 : 1) - wake) * 0.07;
      if (time - before > 28) {
        before = time;
        head = (head + 1) % TICKS;
        ring[head] = m === "listening" ? 0.15 + (level.current ?? 0) * 1.1
          : m === "speaking" ? 0.25 + 0.55 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1))
          : m === "waiting" ? 0.06 + (level.current ?? 0) * 0.5 : 0.04;
      }
      g.clearRect(0, 0, size, size);
      g.save();
      g.translate(size / 2, size / 2);
      const glow = g.createRadialGradient(0, 0, 40, 0, 0, 165);
      glow.addColorStop(0, `rgba(255,184,28,${0.26 * wake})`); glow.addColorStop(1, "rgba(255,184,28,0)");
      g.fillStyle = glow; g.fillRect(-170, -170, 340, 340);
      g.lineCap = "round";
      for (let i = 0; i < TICKS; i++) {
        const age = (head - i + TICKS) % TICKS;
        const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
        const chase = m === "thinking" ? Math.max(0, 1 - (((t * 0.75 * TICKS - i) % TICKS) + TICKS) % TICKS / 46) : 0;
        const v = Math.min(1, ring[i]) * (1 - age / TICKS * 0.75);
        const inner = 88 - v * 10 * wake;
        const outer = 94 + (v * 56 + chase * 16) * wake;
        g.strokeStyle = v > 0.13 || chase > 0.05 ? `rgba(255,${190 + v * 40},${50 + v * 90},${0.5 + 0.5 * Math.max(v, chase)})` : `rgba(255,255,255,${0.32 + 0.18 * wake})`;
        g.lineWidth = i % 11 ? 2 : 3.2;
        g.beginPath(); g.moveTo(Math.cos(a) * inner, Math.sin(a) * inner); g.lineTo(Math.cos(a) * outer, Math.sin(a) * outer); g.stroke();
      }
      const band = parts.current;
      if (band) for (const [i, s] of band.entries()) {
        const gap = 0.05, span = (Math.PI * 2) / band.length;
        const a = i * span - Math.PI / 2 + gap, b = (i + 1) * span - Math.PI / 2 - gap;
        g.lineWidth = s === "now" || s === "ask" ? 6 : 4;
        g.strokeStyle = s === "done" ? "#8fd6bd" : s === "failed" ? "#ff8a7a" : "rgba(255,255,255,.26)";
        g.beginPath(); g.arc(0, 0, 163, a, b); g.stroke();
        if (s === "now" || s === "ask") {
          g.strokeStyle = s === "ask" ? `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 6)})` : "#ffb81c";
          g.beginPath(); g.arc(0, 0, 163, a, s === "ask" ? b : a + (b - a) * (0.25 + 0.7 * (0.5 - 0.5 * Math.cos(t * 2.2)))); g.stroke();
        }
      }
      const beat = 62 + (m === "listening" ? (level.current ?? 0) * 12 : m === "waiting" ? Math.sin(t * 2) * 1.5 : 0);
      // A real push button: brass rim, a groove, and a domed face lit from the top left like everything in the shop.
      const disc = (r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
      const shade = g.createRadialGradient(0, 12, beat, 0, 12, beat + 24);
      shade.addColorStop(0, "rgba(0,0,0,.55)"); shade.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = shade; g.fillRect(-100, -90, 200, 200);
      const brass = g.createLinearGradient(-50, -beat - 9, 50, beat + 9);
      ([[0, "#fff0c4"], [0.3, "#dba541"], [0.52, "#8a5a17"], [0.72, "#c78d2c"], [1, "#5d3c0d"]] as const).forEach(([k, c]) => brass.addColorStop(k, c));
      disc(beat + 9, brass); disc(beat + 2.5, "#33240c");
      const face = g.createRadialGradient(-beat * 0.35, -beat * 0.5, beat * 0.1, 0, 0, beat * 1.05);
      (m === "asleep" ? (["#ffffff", "#eef3f0", "#b4c3bc"] as const) : (["#ffe9a6", "#ffc02e", "#d58600"] as const)).forEach((c, i) => face.addColorStop([0, 0.55, 1][i], c));
      disc(beat, face);
      const shine = g.createLinearGradient(0, -beat, 0, -beat * 0.1);
      shine.addColorStop(0, "rgba(255,255,255,.75)"); shine.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = shine; g.beginPath(); g.ellipse(0, -beat * 0.5, beat * 0.72, beat * 0.42, 0, 0, 7); g.fill();
      g.strokeStyle = g.fillStyle = "#14211f"; g.lineWidth = 6;
      if (m === "asleep" || m === "waiting" || m === "listening") {
        g.beginPath(); g.roundRect(-10, -27, 20, 33, 10); g.fill();
        g.beginPath(); g.arc(0, -4, 20, 0.12, Math.PI - 0.12); g.moveTo(0, 16); g.lineTo(0, 26); g.stroke();
      } else for (let i = -2; i <= 2; i++) {
        const h = m === "thinking" ? 3 + 7 * Math.max(0, Math.sin(t * 6 - i * 0.9)) : 7 + 16 * Math.abs(Math.sin(t * 7 + i));
        g.beginPath(); g.moveTo(i * 12, -h); g.lineTo(i * 12, h); g.stroke();
      }
      g.restore();
      frame = still ? window.setTimeout(() => draw(performance.now()), 400) : requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); clearTimeout(frame); };
  }, [level]);
  return <button type="button" className="halo" onClick={onPress} aria-pressed={mode !== "asleep"} aria-label={label}><canvas ref={canvas} aria-hidden /></button>;
}

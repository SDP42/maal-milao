"use client";

import { useEffect } from "react";

/** Panels marked `data-depth` stand in the lane like boards and turn a little with the pointer. Touch screens and reduced motion keep them still. */
export default function Depth() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0, x = 0, y = 0, toX = 0, toY = 0;
    const step = () => {
      x += (toX - x) * 0.12;
      y += (toY - y) * 0.12;
      document.querySelectorAll<HTMLElement>("[data-depth]").forEach((el) => { el.style.setProperty("--mx", x.toFixed(3)); el.style.setProperty("--my", y.toFixed(3)); });
      frame = Math.abs(toX - x) + Math.abs(toY - y) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => { toX = (e.clientX / innerWidth) * 2 - 1; toY = (e.clientY / innerHeight) * 2 - 1; frame ||= requestAnimationFrame(step); };
    addEventListener("pointermove", move, { passive: true });
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(frame); };
  }, []);
  return null;
}

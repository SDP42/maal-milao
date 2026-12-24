"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useWorldState } from "./store";

const Lane = dynamic(async () => {
  // The sign is painted once, so its lettering has to be ready first.
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-sign").split(",")[0];
  const [lane] = await Promise.all([import("./Lane"), document.fonts.load(`200px ${family}`, "माल").catch(() => [])]);
  return lane;
}, { ssr: false });

class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? null : this.props.children; }
}

let answer: boolean | null = null;
/** Weak phones, data saver and reduced motion get a still picture of the same lane. */
function strong(): boolean {
  if (answer !== null) return answer;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return (answer = false);
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return (answer = !!gl);
}
const never = () => () => {};

/** The lane sits behind every page, so moving between pages is a walk through one shop. The shop's own shutter hides it until it is ready. */
export default function Host() {
  const { on, ready, shot } = useWorldState();
  const threeD = useSyncExternalStore(never, strong, () => false);
  const [late, setLate] = useState(false);
  // The shutter never waits long. Behind it there is always at least a picture of the lane.
  useEffect(() => { const t = setTimeout(() => setLate(true), threeD ? 5000 : 450); return () => clearTimeout(t); }, [threeD]);
  return (
    <div className="world" data-on={on || undefined} data-ready={ready || undefined} data-shot={shot} aria-hidden>
      {threeD && <Guard><Lane /></Guard>}
      <div className="roll" data-up={ready || late || undefined} />
    </div>
  );
}

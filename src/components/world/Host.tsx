"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";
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

/** The lane sits behind every page, so moving between pages is a walk through one shop. */
export default function Host() {
  const { on, shot } = useWorldState();
  const threeD = useSyncExternalStore(never, strong, () => false);
  return <div className="world" data-on={on || undefined} data-shot={shot} aria-hidden>{threeD && <Guard><Lane /></Guard>}</div>;
}

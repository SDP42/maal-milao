"use client";

import dynamic from "next/dynamic";
import { Component, useSyncExternalStore, type ReactNode } from "react";
import { targetTilt } from "./packs";
import type { TaraazuProps } from "./Taraazu";

const Taraazu = dynamic(() => import("./Taraazu"), { ssr: false, loading: () => <div className="twin-wait" aria-hidden /> });

/** A light drawing for weak phones, reduced motion, or no 3D support. */
export function FlatScale({ stacks, hasBill }: TaraazuProps) {
  const tilt = targetTilt(stacks, hasBill) * -57;
  const total = (key: "counted" | "billed") => stacks.reduce((n, s) => n + s[key], 0);
  return (
    <svg className="flat-scale" viewBox="0 0 400 300" role="img" aria-label={`Counted ${total("counted")}, bill ${hasBill ? total("billed") : "not read"}`}>
      <rect width="400" height="300" fill="#0c3b35" /><rect y="262" width="400" height="38" fill="#8a4d27" />
      <path d="M200 70v186M160 260h80" stroke="#d9a441" strokeWidth="9" strokeLinecap="round" />
      <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "200px 72px", transition: "transform .7s cubic-bezier(.3,1.6,.5,1)" }}>
        <path d="M80 72h240" stroke="#d9a441" strokeWidth="7" strokeLinecap="round" />
        {([[80, "counted", "Gina"], [320, "billed", "Bill"]] as const).map(([x, key, name]) => (
          <g key={key} style={{ transform: `rotate(${-tilt}deg)`, transformOrigin: `${x}px 72px`, transition: "transform .7s" }}>
            <path d={`M${x} 72l-58 92h116z`} fill="none" stroke="#d9a441" strokeWidth="2" />
            <rect x={x - 66} y="164" width="132" height="10" rx="5" fill="#d9a441" />
            <text x={x} y="150" textAnchor="middle" fontSize="34" fontWeight="800" fill="#fff8e7">{key === "billed" && !hasBill ? "?" : total(key)}</text>
            <text x={x} y="198" textAnchor="middle" fontSize="16" fill="#ffc21a">{name}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? this.props.fallback : this.props.children; }
}

let answer: boolean | null = null;
function strong(): boolean {
  if (answer !== null) return answer;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const weak = (nav.deviceMemory ?? 8) <= 2 || nav.connection?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.createElement("canvas");
  const gl = weak ? null : canvas.getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return (answer = !!gl);
}
const never = () => () => {};

export default function Twin(props: TaraazuProps) {
  const threeD = useSyncExternalStore(never, strong, () => null);
  if (threeD === null) return <div className="twin-wait" aria-hidden />;
  const flat = <FlatScale {...props} />;
  return threeD ? <Guard fallback={flat}><Taraazu {...props} /></Guard> : flat;
}

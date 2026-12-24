"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import * as paint from "./paint";
import { box, lathe, Many, merge, put, rod, useShape } from "./shapes";
import * as stuff from "./stuff";
import { mood, once } from "./stuff";
import { dice, picture } from "./surface";

const CARGO: [string, string][] = [["Surf", "#1f5fd0"], ["Maggi", "#d99b06"], ["Parle-G", "#d95f22"]];
const print = (kind: number) => once(`carton${kind}`, () => stuff.skin(paint.carton(CARGO[kind][0], CARGO[kind][1])));
/** A packed carton: soft corners, sides pushed out a little by what is inside. */
const cartonShape = () => { const g = new THREE.BoxGeometry(1.15, 1, 1, 6, 6, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.575, y = p.getY(i) / 0.5, z = p.getZ(i) / 0.5; const k = 0.014 * (1 - x * x * y * y) * (1 - z * z * y * y); p.setXYZ(i, p.getX(i) * (1 + k), p.getY(i) * (1 + k * 0.6), p.getZ(i) * (1 + k)); } g.computeVertexNormals(); return g; };

export function Cartons({ at }: { at: [kind: number, x: number, y: number, z: number, size: number, turn: number][] }) {
  const sorted = useMemo(() => CARGO.map((_, k) => at.filter((a) => a[0] === k).map(([, x, y, z, s, t]) => put(x, y, z, [0, t, 0], s))), [at]);
  return <>{sorted.map((m, k) => m.length > 0 && <Many key={k} geometry={once("carton", cartonShape)} material={print(k)} at={m} />)}</>;
}

const cab = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.2, 0); s.quadraticCurveTo(1.27, 0.02, 1.27, 0.12); s.lineTo(1.25, 0.72); s.quadraticCurveTo(1.23, 0.8, 1.19, 0.88); s.lineTo(1.0, 1.36); s.quadraticCurveTo(0.96, 1.46, 0.84, 1.47); s.lineTo(0.1, 1.49); s.quadraticCurveTo(0, 1.49, 0, 1.4); s.lineTo(0, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 1.28, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.08, bevelSegments: 5, curveSegments: 8 }).translate(0, 0, 0.04);
};
const windscreen = () => { const s = new THREE.Shape(); const w = 0.6, a = 0.24; s.moveTo(-w, -a + 0.05); s.quadraticCurveTo(-w, -a, -w + 0.05, -a); s.lineTo(w - 0.05, -a); s.quadraticCurveTo(w, -a, w, -a + 0.05); s.lineTo(w - 0.05, a - 0.05); s.quadraticCurveTo(w - 0.06, a, w - 0.12, a); s.lineTo(-w + 0.12, a); s.quadraticCurveTo(-w + 0.06, a, -w + 0.05, a - 0.05); return new THREE.ShapeGeometry(s, 8); };
const side = () => { const s = new THREE.Shape(); s.moveTo(0.12, 0.78); s.lineTo(1.04, 0.78); s.lineTo(0.88, 1.27); s.quadraticCurveTo(0.86, 1.33, 0.78, 1.33); s.lineTo(0.2, 1.34); s.quadraticCurveTo(0.12, 1.34, 0.12, 1.26); return new THREE.ShapeGeometry(s, 8); };
const wheel = () => lathe([[0.17, -0.1], [0.27, -0.105], [0.3, -0.08], [0.305, 0], [0.3, 0.08], [0.27, 0.105], [0.17, 0.1]], 40).rotateX(Math.PI / 2);
const hub = () => merge([lathe([[0, 0.05], [0.05, 0.075], [0.06, 0.05], [0.12, 0.045], [0.165, 0.09], [0.18, 0.09]], 30).rotateX(Math.PI / 2), ...Array.from({ length: 5 }, (_, i) => new THREE.CylinderGeometry(0.011, 0.011, 0.03, 8).rotateX(Math.PI / 2).translate(Math.cos(i * 1.2566) * 0.085, Math.sin(i * 1.2566) * 0.085, 0.065))]);
const bed = () => merge([box(2.62, 0.09, 1.52, -0.65, 0.5, 0), ...[-0.75, 0.75].map((z) => box(2.62, 0.44, 0.04, -0.65, 0.77, z)), box(0.04, 0.44, 1.5, -1.95, 0.77, 0), box(0.04, 0.6, 1.5, 0.64, 0.85, 0), ...[-0.775, 0.775].flatMap((z) => [box(2.62, 0.04, 0.03, -0.65, 0.97, z), box(2.62, 0.035, 0.025, -0.65, 0.7, z), ...Array.from({ length: 6 }, (_, i) => box(0.045, 0.44, 0.03, -1.9 + i * 0.5, 0.77, z))])]);
const FEET: [number, number][] = [[1.42, 0.7], [1.42, -0.7], [-1.15, 0.7], [-1.15, -0.7]];

/** Words hand-painted on the tailboard, as on most goods carriers. */
const tail = () => picture(640, 176, (g) => { g.fillStyle = "#e9b52c"; g.fillRect(0, 0, 640, 176); g.fillStyle = "#a81f2a"; g.fillRect(0, 0, 640, 26); g.fillRect(0, 150, 640, 26); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#1c2b52"; g.font = "800 70px sans-serif"; g.fillText("HORN  OK  PLEASE", 320, 92, 590); }).map;
const plate = () => picture(256, 72, (g) => { g.fillStyle = "#f2c81e"; g.fillRect(0, 0, 256, 72); g.strokeStyle = "#1b1b1b"; g.lineWidth = 6; g.strokeRect(4, 4, 248, 64); g.fillStyle = "#1b1b1b"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 42px sans-serif"; g.fillText("SAMPLE 24", 128, 39, 226); }).map;

const LOAD = (() => { const r = dice(12); return [
  ...Array.from({ length: 15 }, (_, i): [number, number, number, number, number, number] => [(Math.floor(i / 3) + i) % 3, -1.62 + Math.floor(i / 3) * 0.505, 0.765, 0.45 - (i % 3) * 0.45, 0.425, (r() - 0.5) * 0.06]),
  ...Array.from({ length: 8 }, (_, i): [number, number, number, number, number, number] => [(i * 2) % 3, -1.5 + Math.floor(i / 2) * 0.52, 1.19, 0.28 - (i % 2) * 0.52, 0.42, (r() - 0.5) * 0.16]),
  [0, -1.2, 1.6, 0.05, 0.4, 0.2] as [number, number, number, number, number, number],
]; })();
/** The rope thrown over the load. */
const rope = () => merge([-1.35, -0.55, 0.2].map((x) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.79, 0.62], [-0.77, 1.02], [-0.6, 1.44], [-0.1, 1.47 + (x < -1 ? 0.36 : 0)], [0.42, 1.44], [0.76, 1.02], [0.79, 0.62]].map(([z, y], i) => new THREE.Vector3(x + (i % 2) * 0.04, y, z))), 36, 0.011, 6)));

const lamps = () => once("headlamps", () => new THREE.MeshStandardMaterial({ color: "#fbf3dc", emissive: "#ffe2a6", emissiveIntensity: 0.3, roughness: 0.12 }));

/** A small goods tempo, parked nose towards the shop. */
export default function Tempo() {
  const root = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group>(null);
  const body = once("tempo", () => new THREE.MeshPhysicalMaterial({ color: "#f0b92a", roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12, roughnessMap: null }));
  const dark = once("tint", () => new THREE.MeshPhysicalMaterial({ color: "#0d1518", roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide }));
  useFrame((_, delta) => {
    lamps().emissiveIntensity = 0.3 + mood.dusk * 4;
    // It drives in once, when the lane first opens.
    const g = root.current;
    if (!g || g.position.x <= 4.4) return;
    const step = (4.38 - g.position.x) * Math.min(0.06, delta * 1.25);
    g.position.x += step;
    g.position.y = Math.abs(step) > 0.004 ? Math.sin(g.position.x * 9) * 0.006 : 0;
    if (wheels.current) for (const w of wheels.current.children) w.rotation.z += step / 0.3;
  });
  const glass = useShape(side);
  return (
    <group ref={root} position={[15, 0, 3.35]} rotation={[0, Math.PI, 0]}>
      <group position={[0.7, 0.42, -0.68]}>
        <mesh geometry={useShape(cab)} material={body} castShadow receiveShadow />
        <mesh geometry={useShape(windscreen)} material={dark} position={[1.185, 1.125, 0.68]} rotation={new THREE.Euler(-0.357, Math.PI / 2, 0, "YXZ")} />
        <mesh geometry={glass} material={dark} position={[0, 0, -0.046]} /><mesh geometry={glass} material={dark} position={[0, 0, 1.406]} />
        {/* rubber round the glass, wipers, door lines and handles */}
        {[-0.045, 1.405].map((z) => <mesh key={z} material={stuff.black()} geometry={once(`door${z}`, () => merge([rod([0.1, 0.06, z], [0.1, 1.38, z], 0.006, 6), rod([1.06, 0.06, z], [1.06, 0.76, z], 0.006, 6), rod([0.1, 0.74, z], [1.06, 0.74, z], 0.008, 6), box(0.13, 0.03, 0.03, 0.24, 0.62, z + (z < 0 ? -0.012 : 0.012))]))} />)}
        {[0.17, 1.19].map((z) => <group key={z} position={[1.322, 0.44, z]} rotation={[0, 0, -Math.PI / 2]}>
          <mesh material={stuff.chrome()}><torusGeometry args={[0.108, 0.018, 10, 32]} /></mesh>
          <mesh material={stuff.chrome()} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.108, 0.018, 10, 32]} /></mesh>
          <mesh material={lamps()} scale={[1, 0.34, 1]}><sphereGeometry args={[0.1, 24, 14]} /></mesh>
        </group>)}
        {[0.03, 1.33].map((z) => <mesh key={z} position={[1.325, 0.62, z]} material={once("indicator", () => new THREE.MeshStandardMaterial({ color: "#e8761a", roughness: 0.25, emissive: "#e8761a", emissiveIntensity: 0.15 }))}><boxGeometry args={[0.03, 0.05, 0.09]} /></mesh>)}
        <mesh material={stuff.black()} geometry={once("grille", () => merge([...Array.from({ length: 5 }, (_, k) => box(0.03, 0.018, 0.66, 1.335, 0.36 + k * 0.042, 0.68)), box(0.1, 0.15, 1.46, 1.33, 0.09, 0.68), rod([1.2, 0.9, 0.42], [1.09, 1.18, 0.62], 0.008, 6), rod([1.2, 0.9, 0.86], [1.09, 1.18, 1.06], 0.008, 6)]))} castShadow />
        <mesh position={[1.386, 0.1, 0.68]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.42, 0.118]} /><primitive object={once("plate", () => new THREE.MeshStandardMaterial({ map: plate(), roughness: 0.5 }))} attach="material" /></mesh>
        {[-1, 1].map((s) => { const z = s < 0 ? -0.05 : 1.41; return <mesh key={s} castShadow material={stuff.black()} geometry={once(`mirror${s}`, () => merge([rod([1.08, 0.8, z], [1.18, 0.9, z + s * 0.16], 0.01, 6), rod([1.08, 1.05, z], [1.18, 1.0, z + s * 0.16], 0.01, 6), box(0.03, 0.24, 0.13, 1.19, 0.96, z + s * 0.2)]))} />; })}
      </group>
      <mesh geometry={useShape(bed)} material={body} castShadow receiveShadow />
      {[-0.779, 0.779].map((z) => <mesh key={z} position={[-0.65, 0.83, z]} material={once("stripe", () => new THREE.MeshStandardMaterial({ color: "#a81f2a", roughness: 0.45 }))}><boxGeometry args={[2.6, 0.05, 0.012]} /></mesh>)}
      <mesh position={[-1.975, 0.77, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[1.44, 0.4]} /><primitive object={once("tail", () => new THREE.MeshStandardMaterial({ map: tail(), roughness: 0.5 }))} attach="material" /></mesh>
      <mesh castShadow material={stuff.black()} geometry={once("chassis", () => merge([box(3.9, 0.1, 0.1, -0.1, 0.38, 0.42), box(3.9, 0.1, 0.1, -0.1, 0.38, -0.42), box(0.5, 0.24, 0.24, -0.1, 0.34, 0.6), ...[0.72, -0.72].map((z) => box(0.02, 0.26, 0.24, -1.56, 0.36, z)), ...FEET.map(([x, z]) => box(0.74, 0.03, 0.26, x, 0.645, z))]))} />
      <group ref={wheels}>{FEET.map(([x, z]) => <group key={`${x}${z}`} position={[x, 0.305, z]} rotation={[0, z > 0 ? 0 : Math.PI, 0]}>
        <mesh geometry={once("wheel", wheel)} material={stuff.rubber()} castShadow /><mesh geometry={once("hub", hub)} material={stuff.chrome()} />
      </group>)}</group>
      <Cartons at={LOAD} />
      <mesh geometry={useShape(rope)} castShadow material={once("rope", () => new THREE.MeshStandardMaterial({ color: "#b39a6a", roughness: 1 }))} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.01, 0]} material={stuff.stain("under", paint.under)}><planeGeometry args={[4.9, 2.5]} /></mesh>
    </group>
  );
}

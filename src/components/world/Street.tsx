"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import * as paint from "./paint";
import { box, lathe, Many, merge, put, rod, useShape } from "./shapes";
import * as stuff from "./stuff";
import { mood, once } from "./stuff";
import { dice } from "./surface";

interface Home { x: number; w: number; h: number; wall: string; door: string; z: number; board?: string; balcony?: boolean }
const ROW: Home[] = [
  { x: -11.6, w: 5.2, h: 3.6, wall: "#a8c4bd", door: "#6b4a37", z: 0.1, board: "डेयरी" },
  { x: -5.9, w: 5.8, h: 6.1, wall: "#e2bd85", door: "#2d5678", z: -0.15, board: "सिलाई केंद्र" },
  { x: 5.75, w: 5.6, h: 5.4, wall: "#a9c6d2", door: "#93392e", z: -0.05, balcony: true },
  { x: 11.7, w: 6.0, h: 7.4, wall: "#ecd8ae", door: "#477057", z: 0.15, board: "पुस्तक भंडार" },
  { x: 18.0, w: 6.2, h: 4.8, wall: "#d0917a", door: "#54606e", z: -0.1, board: "मिठाई" },
  { x: 24.6, w: 6.6, h: 6.8, wall: "#d2d8c6", door: "#7a5a2a", z: 0.2 },
  { x: 32.0, w: 8, h: 5.6, wall: "#bda98f", door: "#2d5678", z: 0 },
];
const BOARDS: [string, string, string, string, string][] = [["#f3ead2", "#e6d6b0", "#a32a24", "#d9c79c", "#a32a24"], ["#274f86", "#1b3a68", "#f3ead2", "#0f2444", "#fdf6e2"], ["#b5402f", "#8e2c22", "#ffd873", "#5c1610", "#ffe9a8"]];

interface Hole { x: number; y: number; w: number; h: number }
const PANE = { w: 0.95, h: 1.3 };
/** Where the windows of a wall go. */
const panes = (w: number, from: number, h: number): Hole[] => {
  const cols = Math.max(2, Math.round(w / 2)), rows = Math.max(1, Math.round((h - 0.2) / 3.1));
  return Array.from({ length: cols * rows }, (_, i) => ({ x: ((i % cols) + 0.5) * (w / cols) - w / 2, y: from + (Math.floor(i / cols) + 0.52) * (h / rows), ...PANE }));
};
/** A wall with openings cut right through it, so the sun falls into the windows. */
function front(w: number, from: number, top: number, holes: Hole[]): THREE.BufferGeometry {
  const s = new THREE.Shape([[-w / 2, from], [w / 2, from], [w / 2, top], [-w / 2, top]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const { x, y, w: a, h: b } of holes) s.holes.push(new THREE.Path([[x - a / 2, y - b / 2], [x - a / 2, y + b / 2], [x + a / 2, y + b / 2], [x + a / 2, y - b / 2]].map(([p, q]) => new THREE.Vector2(p, q))));
  return new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false }).translate(0, 0, -0.26);
}

/* Window parts. The middle of the window is the origin and the wall face is z = 0. */
const { w: PW, h: PH } = PANE;
const frame = () => merge([
  ...[-1, 1].map((s) => box(0.06, PH, 0.08, (s * (PW - 0.06)) / 2, 0, -0.12)), ...[-1, 1].map((s) => box(PW, 0.06, 0.08, 0, (s * (PH - 0.06)) / 2, -0.12)), box(0.045, PH, 0.05, 0, 0, -0.13), box(PW, 0.04, 0.05, 0, 0.22, -0.13),
]);
const grill = () => merge([
  ...Array.from({ length: 8 }, (_, i) => box(0.014, PH, 0.014, (i - 3.5) * 0.115, 0, -0.045)), ...[-0.45, -0.15, 0.15, 0.45].map((y) => box(PW, 0.02, 0.01, 0, y, -0.045)),
]);
const ledge = () => merge([box(PW + 0.26, 0.07, 0.26, 0, -PH / 2 - 0.035, 0.05), box(PW + 0.42, 0.07, 0.56, 0, PH / 2 + 0.17, 0.22)]);
const curtain = () => { const g = new THREE.PlaneGeometry(PW * 0.46, PH, 14, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 62) * 0.012 - 0.2); g.computeVertexNormals(); return g; };
/** One leaf of a louvred wooden shutter. */
const leaf = () => { const w = PW / 2, h = PH; return merge([box(0.06, h, 0.04, -w / 2 + 0.03), box(0.06, h, 0.04, w / 2 - 0.03), ...[-1, 0, 1].map((k) => box(w, 0.07, 0.04, 0, k * (h / 2 - 0.035))), ...Array.from({ length: 14 }, (_, i) => new THREE.BoxGeometry(w - 0.1, 0.075, 0.012).rotateX(0.6).translate(0, (i - 6.5) * 0.086, 0))]); };

const CLOTH = ["#8fb0a6", "#c8954f", "#a34f4a", "#5d7ba0", "#d8c9a4"];
const LEAF = ["#2f6f63", "#7a4b2c", "#35588a", "#8c3f34"];

const lamplight = () => once("lamplight", () => new THREE.MeshBasicMaterial({ color: "#ffb765", transparent: true, opacity: 0 }));

/** Every window in the lane, collected so each part is drawn once. */
function Windows({ homes }: { homes: { m: THREE.Matrix4; holes: Hole[] }[] }) {
  const parts = useMemo(() => {
    const rand = dice(41);
    const at: THREE.Matrix4[] = [], curtains: THREE.Matrix4[] = [], cloth: string[] = [], leaves: THREE.Matrix4[] = [], leafTint: string[] = [], lit: THREE.Matrix4[] = [], frames: string[] = [];
    homes.forEach(({ m, holes }, k) => {
      const tint = LEAF[k % LEAF.length];
      for (const { x, y } of holes) {
        const here = m.clone().multiply(put(x, y, 0));
        at.push(here);
        frames.push(rand() > 0.5 ? "#e7e2d4" : tint);
        if (rand() > 0.2) { curtains.push(here.clone().multiply(put((rand() > 0.5 ? 1 : -1) * PW * 0.24, 0, 0))); cloth.push(CLOTH[Math.floor(rand() * 5)]); }
        if (rand() > 0.42) lit.push(here.clone().multiply(put(0, 0, -0.232)));
        const way = rand();
        if (way > 0.25) for (const s of [-1, 1]) {
          const swing = 0.12 + rand() * 0.5;
          leaves.push(here.clone().multiply(put(s * (PW / 2 + 0.02 + (Math.cos(swing) * PW) / 4), 0, 0.03 + (Math.sin(swing) * PW) / 4, [0, -s * swing, 0])));
          leafTint.push(tint);
        }
      }
    });
    return { at, curtains, cloth, leaves, leafTint, lit, frames };
  }, [homes]);
  useFrame(() => { const m = lamplight(); m.opacity = Math.max(0, mood.dusk * 1.3 - 0.35); m.visible = m.opacity > 0.01; });
  const pane = useMemo(() => new THREE.PlaneGeometry(PW, PH).translate(0, 0, -0.235), []);
  const light = useMemo(() => new THREE.PlaneGeometry(PW, PH), []);
  const run = useMemo(() => new THREE.PlaneGeometry(PW + 0.4, 1.25).translate(0, -PH / 2 - 0.68, 0.006), []);
  return (
    <>
      <Many geometry={useShape(frame)} material={once("frame", () => new THREE.MeshStandardMaterial({ roughness: 0.7 }))} at={parts.at} colours={parts.frames} />
      <Many geometry={useShape(grill)} material={once("grill", () => new THREE.MeshStandardMaterial({ color: "#d9d6cb", roughness: 0.55, metalness: 0.3 }))} at={parts.at} />
      <Many geometry={useShape(ledge)} material={stuff.cement("#e6ddcb")} at={parts.at} />
      <Many geometry={pane} material={once("pane", () => new THREE.MeshStandardMaterial({ color: "#10181b", roughness: 0.12, metalness: 0.2 }))} at={parts.at} cast={false} />
      <Many geometry={light} material={lamplight()} at={parts.lit} cast={false} receive={false} />
      <Many geometry={useShape(curtain)} material={once("curtain", () => new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }))} at={parts.curtains} colours={parts.cloth} cast={false} />
      <Many geometry={useShape(leaf)} material={stuff.oldWood("#ffffff")} at={parts.leaves} colours={parts.leafTint} />
      <Many geometry={run} material={stuff.stain("streaks", paint.streaks)} at={parts.at} cast={false} receive={false} />
    </>
  );
}

const tank = () => lathe([[0, 0], [0.6, 0], [0.64, 0.05], ...Array.from({ length: 13 }, (_, i): [number, number] => [i % 2 ? 0.61 : 0.65, 0.1 + i * 0.075]), [0.62, 1.05], [0.42, 1.22], [0.2, 1.27], [0.2, 1.33], [0, 1.34]], 24);
const cooler = () => merge([box(0.84, 0.56, 0.3), new THREE.TorusGeometry(0.2, 0.012, 6, 28).translate(-0.14, 0, 0.155), new THREE.TorusGeometry(0.13, 0.008, 6, 24).translate(-0.14, 0, 0.155), new THREE.TorusGeometry(0.06, 0.008, 6, 18).translate(-0.14, 0, 0.155), ...Array.from({ length: 7 }, (_, i) => box(0.2, 0.012, 0.01, 0.27, -0.18 + i * 0.06, 0.155))]);

function House({ w, h, wall, door, z, x, board, balcony, seed, holes, font }: Home & { seed: number; holes: Hole[]; font: string }) {
  const top = 3.2 + h;
  const half = w / 2 - 0.5;
  const doors = useMemo<Hole[]>(() => [-1, 1].map((s) => ({ x: (s * w) / 4, y: 1.4, w: half, h: 2.5 })), [w, half]);
  const shape = useMemo(() => front(w, 0, top, [...holes, ...doors]), [w, top, holes, doors]);
  useEffect(() => () => shape.dispose(), [shape]);
  const skin = stuff.wall(wall, 1 / 5.2, 1 / 5.2, seed * 0.31);
  const sign = useMemo(() => (board ? new THREE.MeshStandardMaterial({ ...paint.neighbour(board, font, BOARDS[seed % 3], seed), roughness: 1 }) : null), [board, font, seed]);
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={shape} material={skin} castShadow receiveShadow />
      <mesh position={[0, top / 2, -3.26]} castShadow receiveShadow material={skin}><boxGeometry args={[w, top, 6]} /></mesh>
      {doors.map((d) => <mesh key={d.x} position={[d.x, d.y, -0.15]} receiveShadow material={stuff.steel(door)}><planeGeometry args={[d.w, d.h]} /></mesh>)}
      {doors.map((d) => <mesh key={d.x} position={[d.x, 0.24, -0.13]} castShadow receiveShadow material={stuff.steel(door)}><boxGeometry args={[d.w, 0.07, 0.05]} /></mesh>)}
      <mesh position={[0, 3.02, 0.46]} castShadow receiveShadow material={stuff.cement("#dcd2be")}><boxGeometry args={[w, 0.13, balcony ? 1.3 : 1]} /></mesh>
      {sign && <mesh position={[0, 3.42, 0.12]} rotation={[0.05, 0, 0]} castShadow material={sign}><boxGeometry args={[Math.min(w - 1, 3.9), 0.62, 0.05]} /></mesh>}
      <mesh position={[0, top + 0.06, 0.02]} castShadow receiveShadow material={stuff.cement("#e6ddcb")}><boxGeometry args={[w + 0.14, 0.14, 0.5]} /></mesh>
      <mesh position={[0, top + 0.42, -0.08]} castShadow receiveShadow material={skin}><boxGeometry args={[w, 0.62, 0.18]} /></mesh>
      <mesh position={[w * 0.22, top + 0.4, -1.8]} castShadow material={stuff.black()} geometry={once("tank", tank)} />
      <mesh position={[-w / 2 + 0.16, top / 2 + 0.1, 0.07]} castShadow material={once("drain", () => new THREE.MeshStandardMaterial({ color: "#8d9a98", roughness: 0.55 }))}><cylinderGeometry args={[0.052, 0.052, top - 0.2, 10]} /></mesh>
      <mesh position={[0, 0.5, 0.014]} material={stuff.stain("splash", paint.splash)}><planeGeometry args={[w, 0.72]} /></mesh>
      <mesh position={[0, 2.74, 0.02]} rotation={[0, 0, Math.PI]} material={stuff.stain("eaves", paint.splash, 0.6)}><planeGeometry args={[w, 0.5]} /></mesh>
      {seed % 2 === 0 && <mesh position={[w / 2 - 0.62, 3.2 + h * 0.3, 0.2]} castShadow receiveShadow geometry={once("cooler", cooler)} material={once("coolerskin", () => new THREE.MeshStandardMaterial({ color: "#d8d5c9", roughness: 0.6 }))} />}
    </group>
  );
}

/** Cloth over a rail, moving a little in the air. */
function Cloth({ at, w, h, colour, phase }: { at: [number, number, number]; w: number; h: number; colour: string; phase: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const flat = useMemo(() => new THREE.PlaneGeometry(w, h, 14, 8).translate(0, -h / 2, 0), [w, h]);
  useEffect(() => () => flat.dispose(), [flat]);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const p = mesh.current.geometry.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = -p.getY(i) / h; p.setZ(i, 0.05 * Math.sqrt(y) + Math.sin(x * 11 + phase) * 0.035 * (0.35 + y) + Math.sin(t * 1.3 + x * 3 + phase) * 0.03 * y * y); }
    p.needsUpdate = true;
    mesh.current.geometry.computeVertexNormals();
  });
  return <mesh ref={mesh} position={at} geometry={flat} castShadow receiveShadow><meshStandardMaterial color={colour} roughness={0.92} side={THREE.DoubleSide} /></mesh>;
}

const rail = () => merge([...Array.from({ length: 45 }, (_, i) => box(0.016, 0.82, 0.016, -2.42 + i * 0.11, 0.41, 0)), box(4.9, 0.045, 0.045, 0, 0.84, 0), box(4.9, 0.025, 0.025, 0, 0.12, 0), ...[-2.43, 2.43].flatMap((x) => [box(0.05, 0.86, 0.05, x, 0.43, 0), ...Array.from({ length: 6 }, (_, i) => box(0.016, 0.82, 0.016, x, 0.41, -0.12 - i * 0.12)), box(0.04, 0.045, 0.8, x, 0.84, -0.4)])]);
const pot = () => lathe([[0, 0], [0.1, 0], [0.145, 0.22], [0.165, 0.22], [0.165, 0.27], [0.14, 0.27], [0.13, 0.23], [0, 0.23]], 18);
const blade = () => { const g = new THREE.PlaneGeometry(0.075, 0.26, 2, 4).translate(0, 0.13, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.26; p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(0.98, y * 0.9 + 0.08)) * 1.5); p.setZ(i, y * y * 0.09 + Math.abs(p.getX(i)) * 0.4); } g.computeVertexNormals(); return g; };

/** Pots of tulsi and money plant. */
function Plants({ at }: { at: [number, number, number, number][] }) {
  const { pots, leaves, tints } = useMemo(() => {
    const rand = dice(77);
    const pots = at.map(([x, y, z, s]) => put(x, y, z, [0, rand() * 6, 0], s));
    const leaves: THREE.Matrix4[] = [], tints: string[] = [];
    for (const [x, y, z, s] of at) for (let i = 0; i < 46; i++) {
      const a = rand() * 6.28, up = rand(), lean = 0.25 + rand() * 0.95;
      leaves.push(put(x + Math.sin(a) * 0.05 * s, y + (0.22 + up * 0.3) * s, z + Math.cos(a) * 0.05 * s, [lean, a, 0], s * (0.6 + rand() * 0.6)));
      tints.push(`hsl(${96 + rand() * 34},${32 + rand() * 26}%,${20 + rand() * 18}%)`);
    }
    return { pots, leaves, tints };
  }, [at]);
  return <><Many geometry={once("pot", pot)} material={once("terracotta", () => new THREE.MeshStandardMaterial({ color: "#a9583a", roughness: 0.92 }))} at={pots} /><Many geometry={once("blade", blade)} material={once("leaf", () => new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }))} at={leaves} colours={tints} /></>;
}
const PLANTS: [number, number, number, number][] = [[3.6, 3.1, 0.86, 1], [4.05, 3.1, 0.88, 0.85], [7.9, 3.1, 0.84, 1.1], [7.45, 3.1, 0.9, 0.8], [-3.35, 0.18, 0.55, 1.35], [8.9, 0.18, 0.6, 1.3]];

/** Leaves of a tree that stands behind the camera. Only their shadows are drawn. */
function Tree() {
  const group = useRef<THREE.Group>(null);
  const at = useMemo(() => { const rand = dice(5); return Array.from({ length: 420 }, () => { const a = rand() * 6.28, r = Math.sqrt(rand()) * 2.5; return put(Math.cos(a) * r * 1.25, (rand() - 0.5) * 2.5, Math.sin(a) * r * 0.6, [rand() * 6, rand() * 6, rand() * 6], 0.7 + rand() * 1.1); }); }, []);
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (group.current) { group.current.rotation.z = Math.sin(t * 0.7) * 0.02 + Math.sin(t * 1.9) * 0.006; group.current.position.x = -2.4 + Math.sin(t * 0.45) * 0.07; } });
  const hidden = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), []);
  const card = useMemo(() => new THREE.CircleGeometry(0.13, 6).scale(0.62, 1.15, 1), []);
  return <group ref={group} position={[-2.4, 9.6, 4.2]}><Many geometry={card} material={hidden} at={at} receive={false} /></group>;
}

const bikeFrame = () => { const hub: [number, number, number] = [0, 0, 0], front: [number, number, number] = [1.04, 0, 0], low: [number, number, number] = [0.43, -0.04, 0], seat: [number, number, number] = [0.27, 0.52, 0], head: [number, number, number] = [0.86, 0.52, 0], neck: [number, number, number] = [0.9, 0.38, 0]; return merge([rod(hub, low, 0.013), rod(hub, seat, 0.011), rod(low, seat, 0.017), rod(low, neck, 0.018), rod(seat, head, 0.016), rod(neck, front, 0.014), rod(head, neck, 0.02), rod([0.86, 0.52, 0], [0.83, 0.68, 0], 0.012), rod([0.8, 0.7, -0.24], [0.8, 0.7, 0.24], 0.011), rod([0.27, 0.52, 0], [0.25, 0.63, 0], 0.012), box(0.36, 0.02, 0.13, -0.08, 0.4, 0), rod([0, 0, 0.06], [-0.2, 0.39, 0.06], 0.006), rod([0, 0, -0.06], [-0.2, 0.39, -0.06], 0.006), ...[0, 1.04].map((x) => new THREE.TorusGeometry(0.365, 0.02, 6, 26, 2.5).rotateZ(0.5).translate(x, 0, 0))]); };
const tyres = () => merge([0, 1.04].map((x) => new THREE.TorusGeometry(0.33, 0.018, 8, 40).translate(x, 0, 0)));
const rims = () => merge([0, 1.04].flatMap((x) => [new THREE.TorusGeometry(0.306, 0.009, 6, 40).translate(x, 0, 0), new THREE.CylinderGeometry(0.02, 0.02, 0.1, 12).rotateX(Math.PI / 2).translate(x, 0, 0), ...Array.from({ length: 14 }, (_, i) => rod([x, 0, i % 2 ? 0.03 : -0.03], [x + Math.cos((i / 14) * 6.283) * 0.3, Math.sin((i / 14) * 6.283) * 0.3, 0], 0.0022, 4))]));
function Bicycle() {
  return (
    <group position={[4.25, 0.53, 0.62]} rotation={[-0.17, 0.05, 0]}>
      <mesh geometry={useShape(bikeFrame)} castShadow receiveShadow material={once("bike", () => new THREE.MeshPhysicalMaterial({ color: "#1f4a3c", roughness: 0.4, clearcoat: 0.6 }))} />
      <mesh geometry={useShape(tyres)} castShadow material={stuff.rubber()} />
      <mesh geometry={useShape(rims)} castShadow material={stuff.chrome()} />
      <mesh position={[0.22, 0.65, 0]} scale={[1.5, 0.42, 0.85]} castShadow material={stuff.black()}><sphereGeometry args={[0.1, 16, 12]} /></mesh>
      <mesh position={[0.45, -0.02, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={stuff.chrome()}><cylinderGeometry args={[0.09, 0.09, 0.012, 24]} /></mesh>
    </group>
  );
}

function Wires() {
  const lines = useMemo(() => {
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const tube = (points: THREE.Vector3[], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, r, 5);
    const long = [0, 1, 2, 3, 4].map((i) => { const y = 6.3 - i * 0.24; return tube([v(-20, y + 0.4, 2.3), v(-6, y - 0.65 - i * 0.06, 2.35), v(8.5, y, 2.4), v(18, y - 0.7, 2.4), v(30, y, 2.4)], 0.011 + (i % 2) * 0.004); });
    const drops = [[5.2, 5.5, 5.9], [2.2, 4.5, 5.6], [10.6, 4.4, 5.7]].map(([x, y, from]) => tube([v(8.5, from, 2.35), v((8.5 + x) / 2, Math.min(y, from) - 0.35, 1.3), v(x, y, 0.06)], 0.009));
    const loops = [0, 1, 2].map((i) => tube([v(8.46, 5.7, 2.4), v(8.2 - i * 0.07, 5.2 - i * 0.12, 2.5), v(8.45, 4.75 - i * 0.2, 2.52), v(8.72 + i * 0.05, 5.15, 2.45), v(8.52, 5.72, 2.4)], 0.01));
    return merge([...long, ...drops, ...loops]);
  }, []);
  useEffect(() => () => lines.dispose(), [lines]);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useRef<THREE.PointLight>(null);
  useFrame(() => { if (lamp.current) lamp.current.emissiveIntensity = mood.dusk * 7; if (glow.current) glow.current.intensity = mood.dusk * 26; });
  return (
    <group>
      <mesh geometry={lines} castShadow material={stuff.black()} />
      <mesh position={[8.5, 3.4, 2.4]} castShadow receiveShadow material={stuff.cement("#b5b0a4")}><cylinderGeometry args={[0.09, 0.14, 6.9, 14]} /></mesh>
      <mesh position={[8.5, 6.2, 2.4]} castShadow material={stuff.oldWood("#7d6248")}><boxGeometry args={[0.1, 0.1, 1.3]} /></mesh>
      {[-0.5, -0.2, 0.2, 0.5].map((z) => <mesh key={z} position={[8.5, 6.31, 2.4 + z]} material={once("insulator", () => new THREE.MeshStandardMaterial({ color: "#e9e2d2", roughness: 0.25 }))}><cylinderGeometry args={[0.035, 0.05, 0.13, 10]} /></mesh>)}
      <mesh position={[8.5, 1.9, 2.57]} castShadow receiveShadow material={once("meter", () => new THREE.MeshStandardMaterial({ color: "#8f9791", roughness: 0.6, metalness: 0.35 }))}><boxGeometry args={[0.34, 0.46, 0.16]} /></mesh>
      <group position={[8.5, 5.45, 2.5]}>
        <mesh rotation={[1.1, 0, 0]} position={[0, 0.16, 0.42]} castShadow material={stuff.pipe()}><cylinderGeometry args={[0.022, 0.022, 1.0, 8]} /></mesh>
        <mesh position={[0, 0.37, 0.95]} rotation={[0.18, 0, 0]} castShadow material={stuff.pipe()}><boxGeometry args={[0.2, 0.07, 0.42]} /></mesh>
        <mesh position={[0, 0.33, 0.95]} rotation={[0.18, 0, 0]}><boxGeometry args={[0.15, 0.02, 0.34]} /><meshStandardMaterial ref={lamp} color="#fff" emissive="#ffdca0" emissiveIntensity={0} /></mesh>
        <pointLight ref={glow} position={[0, 0.1, 1]} color="#ffc98a" distance={11} decay={1.7} intensity={0} />
      </group>
    </group>
  );
}

export default function Street({ font }: { font: string }) {
  const homes = useMemo(() => {
    const row = ROW.map((r, i) => ({ ...r, seed: i + 2, holes: panes(r.w, 3.2 + (r.balcony ? 0.1 : 0.35), r.h - 0.3), m: put(r.x, 0, r.z) }));
    const end = { x: 0, w: 14, h: 6, wall: "#d6bd93", door: "#477057", z: 0, seed: 14, holes: panes(14, 3.4, 5.6), m: put(38, 0, 5, [0, -Math.PI / 2, 0]) };
    const over = { x: 0, w: 16, h: 5.4, wall: "#c9ae8c", door: "#2d5678", z: 0, seed: 15, holes: panes(16, 3.4, 5), m: put(21, 0, 9, [0, Math.PI, 0]) };
    const shop = { holes: panes(5.56, 3.98, 3.1), m: put(0, 0, 0.012) };
    return { row, end, over, all: [...row, end, over, shop] };
  }, []);
  const ground = once("road", () => stuff.skin(paint.road()));
  const slab = once("slab", () => { const s = paint.stone(); for (const t of [s.map, s.normalMap!, s.roughnessMap!]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(30, 1); } return stuff.skin(s); });
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0, 8]} receiveShadow material={ground}><planeGeometry args={[90, 34]} /></mesh>
      {/* the step along the shops, its worn edge, and the drain beside it */}
      <mesh position={[0, 0.09, 1.0]} receiveShadow castShadow material={stuff.cement("#bdb5a6")}><boxGeometry args={[60, 0.178, 2.0]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.181, 1.0]} receiveShadow material={slab}><planeGeometry args={[60, 2.0]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 2.14]} material={stuff.black()}><planeGeometry args={[60, 0.16]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 2.6]} material={stuff.stain("gutter", paint.splash, 0.55)}><planeGeometry args={[60, 1.1]} /></mesh>
      {homes.row.map((r) => <House key={r.x} {...r} font={font} />)}
      <group position={[38, 0, 5]} rotation={[0, -Math.PI / 2, 0]}><House {...homes.end} font={font} /></group>
      <group position={[21, 0, 9]} rotation={[0, Math.PI, 0]}><House {...homes.over} font={font} /></group>
      <Windows homes={homes.all} />
      <mesh position={[5.75, 3.08, 1.04]} geometry={useShape(rail)} castShadow receiveShadow material={once("rail", () => new THREE.MeshStandardMaterial({ color: "#2c4a44", roughness: 0.55, metalness: 0.4 }))} />
      <Cloth at={[4.85, 3.95, 1.07]} w={0.86} h={1.15} colour="#c2336b" phase={0} />
      <Cloth at={[5.75, 3.95, 1.07]} w={0.62} h={0.7} colour="#f0e6d2" phase={2} />
      <Cloth at={[6.55, 3.95, 1.07]} w={0.74} h={0.95} colour="#e79a24" phase={4} />
      <Plants at={PLANTS} />
      <Bicycle />
      <Tree />
      <Wires />
    </group>
  );
}

"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { packShape, packTexture, type Shape } from "@/components/scene/packs";
import * as paint from "./paint";
import Scale from "./Scale";
import { box, lathe, Many, merge, put, useShape } from "./shapes";
import { useWorldState, type Bay } from "./store";
import * as stuff from "./stuff";
import { indoors, mood, once, skin } from "./stuff";
import { dice } from "./surface";

const COUNTER_Y = 0.98;
const SCALE = 0.36;

/* Shelves */

const bayAt = (i: number) => ({ x: i % 2 ? 1.2 : -1.2, y: 2.52 - Math.floor(i / 2) * 0.52 });
const COLS = 13;
const TOTAL = COLS * 4;
const dummy = new THREE.Object3D();

function ShelfBay({ bay, index, lit, font }: { bay: Bay; index: number; lit: boolean; font: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const forward = useRef(0);
  const shape = bay.shape ?? "box";
  const pack = useMemo(() => packShape(shape, 0.15, 0.19, 0.09, false), [shape]);
  const cover = useMemo(() => indoors(new THREE.MeshPhysicalMaterial({ map: packTexture(bay.label, bay.color, false, shape), normalMap: shape === "pouch" ? stuff.film() : null, normalScale: new THREE.Vector2(0.55, 0.55), roughness: shape === "box" ? 0.46 : 0.3, clearcoat: shape === "box" ? 0.25 : 0.7, clearcoatRoughness: 0.25, emissive: "#ffb81c", emissiveIntensity: 0 }), 0.5), [bay.label, bay.color, shape]);
  const label = useMemo(() => paint.tag(bay.finished ? `${bay.label} khatam` : bay.label, bay.finished, font), [bay.label, bay.finished, font]);
  useEffect(() => () => pack.dispose(), [pack]);
  useEffect(() => () => { cover.map?.dispose(); cover.dispose(); }, [cover]);
  useEffect(() => () => label.dispose(), [label]);
  const want = bay.finished ? 0 : Math.min(TOTAL, bay.pieces);
  const shown = useRef(0);
  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    // The one being spoken about steps forward.
    forward.current += ((lit ? 1 : 0) - forward.current) * Math.min(1, delta * 5);
    m.position.z = forward.current * 0.07;
    (m.material as THREE.MeshPhysicalMaterial).emissiveIntensity = forward.current * 0.16;
    if (shown.current === want) return;
    shown.current = want > shown.current ? Math.min(want, shown.current + Math.max(0.5, delta * 34)) : Math.max(want, shown.current - Math.max(1, delta * 60));
    m.count = Math.ceil(shown.current);
    for (let i = 0; i < m.count; i++) {
      const col = i % COLS, high = Math.floor(i / COLS) % 2, deep = Math.floor(i / (COLS * 2));
      dummy.position.set((col - (COLS - 1) / 2) * 0.17 + (((i * 29) % 7) - 3) * 0.0016, 0.1 + high * 0.196, 0.1 - deep * 0.12 + (((i * 17) % 5) - 2) * 0.004);
      dummy.rotation.set(high ? -0.02 : 0, (((i * 37) % 11) - 5) * 0.018, (((i * 23) % 9) - 4) * 0.004);
      dummy.scale.setScalar(Math.min(1, shown.current - i));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const { x, y } = bayAt(index);
  return (
    <group position={[x, y, -2.72]}>
      <instancedMesh ref={mesh} args={[pack, cover, TOTAL]} count={0} castShadow receiveShadow frustumCulled={false} />
      <mesh position={[-0.62, -0.04, 0.232]}><planeGeometry args={[0.92, 0.082]} /><meshStandardMaterial map={label} roughness={0.7} emissive="#ffb81c" emissiveIntensity={lit ? 0.7 : 0} /></mesh>
    </group>
  );
}

/** A plank. Its grain always runs along its length. */
function Board({ at, long, thick = 0.035, deep, turn = 0 }: { at: [number, number, number]; long: number; thick?: number; deep: number; turn?: number }) {
  return <mesh position={at} rotation={[0, 0, turn]} material={stuff.wood()} castShadow receiveShadow><boxGeometry args={[long, thick, deep]} /></mesh>;
}

const jar = () => lathe([[0, 0], [0.086, 0], [0.096, 0.014], [0.096, 0.225], [0.082, 0.256], [0.074, 0.264]], 20);
const lid = () => merge([new THREE.CylinderGeometry(0.081, 0.081, 0.034, 20).translate(0, 0.28, 0), new THREE.CylinderGeometry(0.05, 0.07, 0.01, 20).translate(0, 0.301, 0)]);
const inside = () => { const g = new THREE.CylinderGeometry(0.087, 0.087, 0.24, 18).translate(0, 0.127, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * 0.6); return g; };
const SWEETS = ["#cf6a2a", "#e6b13c", "#8a4425", "#e2d6b4", "#93a042", "#b23a3a", "#d98aa0"];

/** Glass jars on the side walls and on the counter. */
function Jars() {
  const { jars, fills, tints, caps } = useMemo(() => {
    const rand = dice(19);
    const jars: THREE.Matrix4[] = [], fills: THREE.Matrix4[] = [], tints: string[] = [], caps: string[] = [];
    const add = (x: number, y: number, z: number, s = 1) => {
      const full = 0.5 + rand() * 0.45;
      jars.push(put(x, y, z, [0, rand() * 6, 0], s));
      fills.push(put(x, y, z, [0, rand() * 6, 0], [s, s * full, s]));
      tints.push(SWEETS[Math.floor(rand() * SWEETS.length)]);
      caps.push(["#c9ccc8", "#b23a2c", "#1f6a58", "#e6b13c"][Math.floor(rand() * 4)]);
    };
    for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) add(side * 2.4 + (rand() - 0.5) * 0.02, 0.917 + r * 0.52, -2.35 + k * 0.23 + (rand() - 0.5) * 0.02);
    for (const [x, z] of [[0.88, -0.36], [1.1, -0.36], [1.1, -0.6]]) add(x, COUNTER_Y, z, 1.06);
    return { jars, fills, tints, caps };
  }, []);
  return (
    <>
      <Many geometry={once("inside", inside)} material={once("sweets", () => { const m = indoors(skin(once("grain", paint.grain), {}), 0.4); return m; })} at={fills} colours={tints} cast={false} />
      <Many geometry={once("jar", jar)} material={once("glass", () => new THREE.MeshPhysicalMaterial({ color: "#eef8f4", transparent: true, opacity: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, side: THREE.DoubleSide }))} at={jars} cast={false} receive={false} />
      <Many geometry={once("lid", lid)} material={once("lids", () => new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.45 }))} at={jars} colours={caps} />
    </>
  );
}

/** The glass front of the counter, with soaps, tea and matches behind it. */
const STOCK: [string, string, Shape][] = [["Chai", "#a5522a", "box"], ["Sabun", "#2f8f8a", "box"], ["Masala", "#c5402a", "pouch"], ["Agarbatti", "#7b4fae", "box"], ["Besan", "#e0a21c", "pouch"], ["Papad", "#3f7f4a", "box"]];
function Display() {
  const goods = useMemo(() => STOCK.map(([label, colour, shape], k) => ({
    key: label,
    pack: packShape(shape, 0.14, 0.2, 0.08, false),
    cover: indoors(new THREE.MeshPhysicalMaterial({ map: packTexture(label, colour, false, shape), normalMap: shape === "pouch" ? stuff.film() : null, roughness: 0.42, clearcoat: 0.4 }), 0.5),
    at: Array.from({ length: 12 }, (_, i) => put(-1.42 + ((k % 3) * 1.0) + (i % 6) * 0.155, (k < 3 ? 0.27 : 0.6) + 0.105, 0.12 - Math.floor(i / 6) * 0.12, [0, (((i * 31) % 7) - 3) * 0.03, 0])),
  })), []);
  useEffect(() => () => goods.forEach((g) => { g.pack.dispose(); g.cover.map?.dispose(); g.cover.dispose(); }), [goods]);
  return (
    <group>
      <mesh position={[0, 0.56, -0.2]} material={once("back", () => indoors(new THREE.MeshStandardMaterial({ color: "#4a3a2a", roughness: 0.9 })))}><boxGeometry args={[3.2, 0.78, 0.03]} /></mesh>
      <Board at={[0, 0.255, 0.05]} long={3.2} thick={0.03} deep={0.5} />
      <Board at={[0, 0.59, 0.05]} long={3.16} thick={0.02} deep={0.44} />
      {goods.map((g) => <Many key={g.key} geometry={g.pack} material={g.cover} at={g.at} />)}
      <mesh position={[0, 0.6, 0.325]}><planeGeometry args={[3.14, 0.68]} /><meshPhysicalMaterial color="#dff2ea" transparent opacity={0.14} roughness={0.03} clearcoat={1} clearcoatRoughness={0.02} depthWrite={false} /></mesh>
      <mesh castShadow receiveShadow material={once("trim", () => new THREE.MeshStandardMaterial({ color: "#b9bfba", metalness: 0.85, roughness: 0.34 }))} geometry={once("trimshape", () => merge([box(3.26, 0.035, 0.035, 0, 0.945, 0.33), box(3.26, 0.035, 0.035, 0, 0.262, 0.33), ...[-1.61, -0.54, 0.54, 1.61].map((x) => box(0.035, 0.7, 0.035, x, 0.6, 0.33))]))} />
      <mesh position={[0, 0.13, 0.31]} castShadow receiveShadow material={stuff.oldWood("#2c6c5c")}><boxGeometry args={[3.24, 0.26, 0.05]} /></mesh>
      {[-1.62, 1.62].map((x) => <mesh key={x} position={[x, 0.5, 0]} castShadow receiveShadow material={stuff.oldWood("#2c6c5c")}><boxGeometry args={[0.05, 0.94, 0.66]} /></mesh>)}
    </group>
  );
}

/** Strips of sachets hanging in the doorway, moving a little in the air. */
function Sachets() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const strips = useMemo(() => [-2.25, -2.02, -1.8, 1.72, 1.95, 2.2].map((x, i) => ({ x, n: 8 + (i % 3) * 2, c: ["#d23b5a", "#2f8f6f", "#e8a21a", "#3f6fc4", "#b0452a", "#7b4fae"][i] })), []);
  const total = strips.reduce((n, s) => n + s.n, 0);
  const pack = useMemo(() => packShape("pouch", 0.132, 0.122, 0.026, false), []);
  const cover = once("sachet", () => new THREE.MeshPhysicalMaterial({ ...paint.sachet(), roughness: 1, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  useEffect(() => () => pack.dispose(), [pack]);
  useEffect(() => {
    let i = 0;
    for (const s of strips) for (let k = 0; k < s.n; k++) mesh.current?.setColorAt(i++, new THREE.Color(s.c).offsetHSL(0, 0, (k % 2) * 0.04));
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [strips]);
  useFrame(({ clock }) => {
    if (!mesh.current) return;
    let i = 0;
    for (const s of strips) for (let k = 0; k < s.n; k++) {
      const sway = Math.sin(clock.elapsedTime * 1.1 + s.x * 2) * 0.004 * k;
      dummy.position.set(s.x + sway, 2.72 - k * 0.123, 0.06 + sway);
      dummy.rotation.set(0.05, Math.sin(s.x * 9 + k) * 0.16 + sway * 4, sway);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i++, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[pack, cover, total]} castShadow frustumCulled={false} />;
}

/** Jute sacks with the mouth rolled down. */
function sackShape(): THREE.BufferGeometry {
  const g = lathe([[0, 0], [0.22, 0], [0.285, 0.035], [0.318, 0.12], [0.32, 0.26], [0.3, 0.4], [0.268, 0.49], [0.262, 0.53], [0.3, 0.52], [0.322, 0.55], [0.318, 0.59], [0.285, 0.612], [0.25, 0.6], [0.238, 0.55], [0.235, 0.5]], 44);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), low = 1 - Math.min(1, y / 0.62);
    const k = 1 + 0.035 * Math.sin(a * 3 + y * 6) + 0.022 * Math.sin(a * 7 - y * 15) * (0.4 + low) + 0.016 * Math.sin(a * 13 + y * 31);
    p.setXYZ(i, x * k, y + 0.012 * Math.sin(a * 4), z * k);
  }
  g.computeVertexNormals();
  return g;
}
const heap = () => { const g = lathe([[0.24, 0], [0.205, 0.05], [0.14, 0.105], [0.07, 0.142], [0, 0.155]], 30); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); p.setY(i, p.getY(i) + Math.sin(a * 3) * 0.008 + Math.sin(a * 7) * 0.004); } g.computeVertexNormals(); return g; };
function Sack({ x, z, colour, turn }: { x: number; z: number; colour: string; turn: number }) {
  return (
    <group position={[x, 0.18, z]} rotation={[0, turn, 0]}>
      <mesh geometry={once("sack", sackShape)} material={stuff.burlap()} castShadow receiveShadow />
      <mesh position={[0, 0.545, 0]} geometry={once("heap", heap)} material={stuff.grain(colour)} castShadow receiveShadow />
      <mesh position={[0.07, 0.66, 0.05]} rotation={[0.2, 0.4, -0.75]} castShadow material={stuff.chrome()} geometry={once("scoop", () => merge([new THREE.CylinderGeometry(0.05, 0.05, 0.13, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), new THREE.CylinderGeometry(0.01, 0.01, 0.11, 8).rotateZ(Math.PI / 2).translate(0.12, 0, 0)]))} />
    </group>
  );
}

/** Marigolds and mango leaves strung along the awning. */
function Garland() {
  const { flowers, tints, leaves } = useMemo(() => {
    const rand = dice(61);
    const flowers: THREE.Matrix4[] = [], tints: string[] = [], leaves: THREE.Matrix4[] = [];
    const ends = [-2.6, -1.3, 0, 1.3, 2.6];
    for (let s = 0; s < 4; s++) for (let i = 0; i <= 26; i++) {
      const t = i / 26, x = ends[s] + (ends[s + 1] - ends[s]) * t, y = 2.42 - Math.sin(Math.PI * t) * 0.17;
      flowers.push(put(x, y, 1.6 + (rand() - 0.5) * 0.012, [rand() * 6, rand() * 6, 0], 0.8 + rand() * 0.35));
      tints.push(rand() > 0.42 ? "#ee7d12" : "#f7b81a");
      if (i % 5 === 2) leaves.push(put(x, y - 0.02, 1.6, [Math.PI + 0.15, (rand() - 0.5) * 0.9, 0], 0.72));
    }
    for (const x of ends) for (let k = 0; k < 9; k++) { flowers.push(put(x + (rand() - 0.5) * 0.01, 2.4 - k * 0.043, 1.6, [rand() * 6, rand() * 6, 0], 0.95)); tints.push(k % 3 === 2 ? "#f7b81a" : "#ee7d12"); }
    return { flowers, tints, leaves };
  }, []);
  const bloom = once("marigold", () => { const g = new THREE.IcosahedronGeometry(0.029, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 420) * Math.sin(p.getY(i) * 420 + 1) * Math.sin(p.getZ(i) * 420 + 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k); } g.computeVertexNormals(); return g; });
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (group.current) group.current.rotation.x = Math.sin(clock.elapsedTime * 0.9) * 0.012; });
  return (
    <group position={[0, 2.45, 1.6]}><group ref={group}><group position={[0, -2.45, -1.6]}>
      <Many geometry={bloom} material={once("petals", () => new THREE.MeshStandardMaterial({ roughness: 0.88 }))} at={flowers} colours={tints} />
      <Many geometry={once("mango", () => { const g = new THREE.PlaneGeometry(0.06, 0.24, 2, 6).translate(0, 0.12, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.24; p.setX(i, p.getX(i) * Math.sin(Math.PI * Math.min(0.99, y * 0.94 + 0.05)) * 1.3); p.setZ(i, Math.abs(p.getX(i)) * 0.5 + y * y * 0.03); } g.computeVertexNormals(); return g; })} material={once("mangoleaf", () => new THREE.MeshStandardMaterial({ color: "#3d6b2f", roughness: 0.5, side: THREE.DoubleSide }))} at={leaves} />
      {/* a lemon and seven chillies, against the evil eye */}
      <group position={[0.65, 2.2, 1.6]}>
        <mesh material={once("lemon", () => new THREE.MeshStandardMaterial({ color: "#e8d02a", roughness: 0.5 }))} scale={[1, 1.2, 1]} castShadow><sphereGeometry args={[0.03, 16, 12]} /></mesh>
        {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[(i % 2 ? 0.02 : -0.02), -0.045 - i * 0.011, 0.004 * (i % 3)]} rotation={[0, i, Math.PI + (i % 2 ? 0.7 : -0.7)]} material={once("chilli", () => new THREE.MeshStandardMaterial({ color: "#3f8a2c", roughness: 0.35 }))}><coneGeometry args={[0.008, 0.085, 8]} /></mesh>)}
        <mesh position={[0, 0.12, 0]} material={stuff.black()}><cylinderGeometry args={[0.002, 0.002, 0.24, 4]} /></mesh>
      </group>
    </group></group></group>
  );
}

const filament = () => once("filament", () => new THREE.MeshStandardMaterial({ color: "#f3e2b8", emissive: "#ffb347", emissiveIntensity: 0, roughness: 0.3 }));

/** Small bulbs round the board and the awning. They glow once it gets dark. */
function Bulbs() {
  const at = useMemo(() => {
    const list: THREE.Matrix4[] = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; list.push(put(-2.66 + t * 5.32, 4.14, 0.22)); if (i % 2 === 0) list.push(put(-2.66 + t * 5.32, 2.36 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.12 + 0.1, 1.63)); }
    for (let i = 1; i < 8; i++) for (const s of [-1, 1]) list.push(put(s * 2.68, 4.14 - i * 0.125, 0.24));
    return list;
  }, []);
  useFrame(({ clock }) => { filament().emissiveIntensity = Math.max(0, mood.dusk - 0.2) * (5.5 + Math.sin(clock.elapsedTime * 2.2) * 0.8); });
  return <Many geometry={once("bulb", () => new THREE.SphereGeometry(0.018, 10, 8))} material={filament()} at={at} cast={false} receive={false} />;
}

function Fan() {
  const blades = useRef<THREE.Group>(null);
  useFrame((_, d) => { if (blades.current) blades.current.rotation.y += Math.min(d, 0.05) * 5.5; });
  const metal = once("fan", () => new THREE.MeshStandardMaterial({ color: "#8c5a3a", roughness: 0.42, metalness: 0.35 }));
  return (
    <group position={[-0.5, 2.78, -1.35]}>
      <mesh position={[0, 0.17, 0]} material={metal}><cylinderGeometry args={[0.014, 0.014, 0.34, 8]} /></mesh>
      <mesh material={metal}><cylinderGeometry args={[0.1, 0.12, 0.09, 24]} /></mesh>
      <group ref={blades}>{[0, 1, 2].map((k) => <group key={k} rotation={[0, (k * Math.PI * 2) / 3, 0]}><mesh position={[0.4, -0.02, 0]} rotation={[0.16, 0, 0]} material={metal}><boxGeometry args={[0.6, 0.008, 0.13]} /></mesh></group>)}</group>
    </group>
  );
}

const can = () => lathe([[0, 0], [0.12, 0], [0.135, 0.02], [0.135, 0.09], [0.125, 0.105], [0.135, 0.12], [0.135, 0.2], [0.125, 0.215], [0.135, 0.23], [0.135, 0.31], [0.12, 0.35], [0.05, 0.39], [0.032, 0.4], [0.032, 0.44], [0, 0.44]], 28);
const cloth = () => { const g = new THREE.PlaneGeometry(5.5, 1.75, 88, 16); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 5.2) * 0.02 * (0.7 - y) - Math.cos((y / 1.75) * Math.PI) * 0.1 + Math.sin(x * 17 + y * 5) * 0.006); } g.computeVertexNormals(); return g; };
/** The scalloped edge that hangs from the front of the awning. */
const valance = () => {
  const s = new THREE.Shape();
  const n = 16, w = 5.5 / n;
  s.moveTo(-2.75, 0.01); s.lineTo(-2.75, -0.13);
  for (let i = 0; i < n; i++) s.quadraticCurveTo(-2.75 + (i + 0.5) * w, -0.27, -2.75 + (i + 1) * w, -0.13);
  s.lineTo(2.75, 0.01);
  const g = new THREE.ShapeGeometry(s, 8);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { uv.setXY(i, (p.getX(i) + 2.75) / 5.5, 0.06); p.setZ(i, Math.sin(p.getX(i) * 5.2) * 0.022); }
  g.computeVertexNormals();
  return g;
};
const HOLES = [-1, 0, 1].map((k) => k * (5.56 / 3));
/** The wall above the shop, open where its three windows are. */
function upper(): THREE.BufferGeometry {
  const s = new THREE.Shape([[-2.78, 3.12], [2.78, 3.12], [2.78, 7.2], [-2.78, 7.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const y = 3.98 + 0.52 * 3.1;
  for (const x of HOLES) s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(x + a * 0.475, y + b * 0.65))));
  return new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false }).translate(0, 0, -0.248);
}

export default function Shop({ font }: { font: string }) {
  const { stacks, hasBill, bays, lit } = useWorldState();
  const shutter = useRef<THREE.Group>(null);
  const tube = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    // The shutter slides down behind the board at closing time.
    if (shutter.current) shutter.current.position.y = 2.72 - mood.dusk * 0.95;
    if (tube.current) tube.current.emissiveIntensity = 2.2 + mood.dusk * 2;
  });
  const lime = "#cbd8c6";
  const inner = once("inner", () => indoors(skin(paint.cut(once("plaster", paint.plaster), 1, 0.6, 0.2), { color: "#e4d3a6", bump: 0.6 }), 0.78));
  const awning = once("awning", () => skin(paint.awning(), { side: THREE.DoubleSide, bump: 0.7 }));
  return (
    <group>
      {/* walls, floor, ceiling */}
      <mesh position={[0, 1.6, -3]} receiveShadow material={inner}><boxGeometry args={[5.4, 3.2, 0.1]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 2.68, 1.6, -1.49]} receiveShadow castShadow material={stuff.wall(lime, 0.6, 0.6, 1.3)}><boxGeometry args={[0.2, 3.2, 3.1]} /></mesh>)}
      <mesh position={[0, 0.08, -1.4]} receiveShadow material={once("floor", () => { const s = paint.stone(); for (const t of [s.map, s.normalMap!, s.roughnessMap!]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1.2); } return indoors(skin(s, { color: "#b8aa94" }), 0.8); })}><boxGeometry args={[5.3, 0.16, 3.1]} /></mesh>
      <mesh position={[0, 3.16, -1.5]} castShadow material={inner}><boxGeometry args={[5.4, 0.14, 3.0]} /></mesh>
      {/* upstairs */}
      <mesh geometry={useShape(upper)} castShadow receiveShadow material={stuff.wall(lime, 1 / 5.2, 1 / 5.2, 0.7)} />
      <mesh position={[0, 5.2, -3.26]} castShadow receiveShadow material={stuff.wall(lime, 1 / 5.2, 1 / 5.2, 0.7)}><boxGeometry args={[5.56, 4.0, 6]} /></mesh>
      <mesh position={[0, 7.27, 0.05]} castShadow receiveShadow material={stuff.cement("#e2dfcd")}><boxGeometry args={[5.7, 0.16, 0.55]} /></mesh>
      <mesh position={[0, 7.62, -0.06]} castShadow receiveShadow material={stuff.wall(lime, 1 / 5.2, 1 / 5.2, 0.7)}><boxGeometry args={[5.56, 0.56, 0.18]} /></mesh>
      {/* the painted board, on its iron frame */}
      <group position={[0, 3.63, 0.2]} rotation={[0.07, 0, 0]}>
        <mesh castShadow receiveShadow material={stuff.oldWood("#3a2a1e")}><boxGeometry args={[5.42, 1.02, 0.07]} /></mesh>
        <mesh position={[0, 0, 0.042]} receiveShadow><planeGeometry args={[5.3, 0.93]} /><primitive object={once("sign", () => new THREE.MeshPhysicalMaterial({ ...paint.signboard(font), roughness: 1, clearcoat: 0.35, clearcoatRoughness: 0.4 }))} attach="material" /></mesh>
      </group>
      {/* awning */}
      <group position={[0, 2.93, 0.78]} rotation={[-1.22, 0, 0]}><mesh geometry={useShape(cloth)} material={awning} castShadow receiveShadow /></group>
      <mesh position={[0, 2.63, 1.605]} geometry={useShape(valance)} material={awning} castShadow receiveShadow />
      <mesh position={[0, 2.625, 1.585]} rotation={[0, 0, Math.PI / 2]} castShadow material={stuff.pipe()}><cylinderGeometry args={[0.018, 0.018, 5.4, 8]} /></mesh>
      {[-2.6, 2.6].map((x) => <mesh key={x} position={[x, 1.4, 1.56]} castShadow material={stuff.pipe()}><cylinderGeometry args={[0.023, 0.023, 2.45, 10]} /></mesh>)}
      {/* rolling shutter: its box, its rails, and the part that comes down */}
      <mesh position={[0, 3.0, -0.34]} rotation={[0, 0, Math.PI / 2]} castShadow material={stuff.steel("#2f7565")}><cylinderGeometry args={[0.13, 0.13, 5.1, 20]} /></mesh>
      {[-2.54, 2.54].map((x) => <mesh key={x} position={[x, 1.55, -0.3]} material={stuff.pipe()}><boxGeometry args={[0.05, 2.75, 0.06]} /></mesh>)}
      <group ref={shutter} position={[0, 2.72, -0.3]}><mesh position={[0, 1.35, 0]} castShadow receiveShadow material={stuff.steel("#2f7565")}><planeGeometry args={[5.05, 2.7]} /></mesh><mesh position={[0, 0, 0]} castShadow material={stuff.pipe()}><boxGeometry args={[5.05, 0.06, 0.05]} /></mesh></group>
      {/* tube light */}
      <mesh position={[0, 3.02, -1.6]} material={once("batten", () => new THREE.MeshStandardMaterial({ color: "#e8e6dc", roughness: 0.6 }))}><boxGeometry args={[1.36, 0.05, 0.07]} /></mesh>
      <mesh position={[0, 2.975, -1.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 1.24, 12]} /><meshStandardMaterial ref={tube} color="#fff" emissive="#fff0cc" emissiveIntensity={2.2} /></mesh>
      <Fan />
      {/* shelves */}
      {[0, 1, 2, 3, 4].map((r) => <Board key={r} at={[0, 2.5 - r * 0.52, -2.74]} long={4.95} deep={0.42} />)}
      {[-2.46, 0, 2.46].map((x) => <Board key={x} at={[x, 1.7, -2.74]} long={2.75} thick={0.045} deep={0.42} turn={Math.PI / 2} />)}
      {[-1, 1].map((s) => [0, 1, 2, 3].map((r) => <mesh key={`${s}${r}`} position={[s * 2.42, 0.9 + r * 0.52, -1.45]} rotation={[0, Math.PI / 2, 0]} material={stuff.wood()} castShadow receiveShadow><boxGeometry args={[2.2, 0.03, 0.34]} /></mesh>))}
      {bays.slice(0, 8).map((b, i) => <ShelfBay key={b.id} bay={b} index={i} lit={lit === b.id} font={font} />)}
      <Jars />
      <Sachets />
      {/* counter */}
      <group position={[-0.3, 0, -0.5]}>
        <RoundedBox args={[3.36, 0.055, 0.82]} radius={0.02} position={[0, COUNTER_Y - 0.028, 0]} castShadow receiveShadow material={stuff.counter()} />
        <Display />
        <group position={[0, COUNTER_Y, -0.02]} scale={SCALE}><Scale stacks={stacks} hasBill={hasBill} /></group>
        {/* the red bahi, tied with string, and a calculator */}
        <group position={[-1.42, COUNTER_Y, 0.16]} rotation={[0, 0.25, 0]}>
          <mesh position={[0, 0.027, 0]} castShadow material={once("pages", () => new THREE.MeshStandardMaterial({ color: "#efe3c4", roughness: 0.95 }))}><boxGeometry args={[0.225, 0.036, 0.305]} /></mesh>
          {[0.006, 0.048].map((y) => <mesh key={y} position={[0, y, 0]} castShadow material={once("bahi", () => skin(once("cement", paint.cement), { color: "#b11d2c", bump: 0.5 }))}><boxGeometry args={[0.24, 0.008, 0.32]} /></mesh>)}
          <mesh position={[0, 0.029, 0]} material={once("string", () => new THREE.MeshStandardMaterial({ color: "#f1e6cc", roughness: 1 }))} geometry={once("tie", () => merge([box(0.25, 0.052, 0.006), box(0.006, 0.052, 0.33)]))} />
        </group>
        <group position={[-1.12, COUNTER_Y + 0.012, 0.24]} rotation={[0, -0.18, 0]}>
          <mesh castShadow material={stuff.black()}><boxGeometry args={[0.1, 0.022, 0.15]} /></mesh>
          <mesh material={once("keys", () => new THREE.MeshStandardMaterial({ color: "#cfd3ce", roughness: 0.6 }))} geometry={once("keyshape", () => merge([box(0.078, 0.004, 0.026, 0, 0.012, -0.052), ...Array.from({ length: 16 }, (_, i) => box(0.014, 0.006, 0.014, -0.03 + (i % 4) * 0.02, 0.013, -0.018 + Math.floor(i / 4) * 0.022))]))} />
        </group>
      </group>
      {/* QR stand on a stool by the door */}
      <group position={[1.62, 0.18, 0.1]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow material={once("stool", () => new THREE.MeshPhysicalMaterial({ color: "#b3472f", roughness: 0.42, clearcoat: 0.4 }))}><cylinderGeometry args={[0.27, 0.26, 0.04, 32]} /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} position={[Math.sin(k * 2.09) * 0.18, 0.36, Math.cos(k * 2.09) * 0.18]} castShadow material={stuff.pipe()}><cylinderGeometry args={[0.018, 0.018, 0.7, 8]} /></mesh>)}
        <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={stuff.pipe()}><torusGeometry args={[0.18, 0.012, 6, 28]} /></mesh>
        <group position={[-0.05, 0.98, 0]} rotation={[-0.14, 0.12, 0]}>
          <RoundedBox args={[0.31, 0.42, 0.02]} radius={0.01} castShadow><meshStandardMaterial color="#14211f" roughness={0.35} /></RoundedBox>
          <mesh position={[0, 0, 0.012]}><planeGeometry args={[0.285, 0.38]} /><primitive object={once("card", () => new THREE.MeshPhysicalMaterial({ ...paint.counterCard(font), roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.08 }))} attach="material" /></mesh>
        </group>
      </group>
      <Sack x={-2.15} z={0.62} colour="#f6ecd2" turn={0.3} /><Sack x={-1.48} z={0.74} colour="#e2a02c" turn={1.4} /><Sack x={-0.82} z={0.66} colour="#9a5230" turn={2.6} />
      {/* water cans by the wall */}
      <Many geometry={once("can", can)} material={once("bluewater", () => new THREE.MeshPhysicalMaterial({ color: "#5fa8d8", roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82 }))} at={CANS} />
      {/* oil tins inside */}
      <Many geometry={once("tin", () => merge([box(0.24, 0.35, 0.24, 0, 0.175, 0), box(0.248, 0.012, 0.248, 0, 0.344, 0), box(0.248, 0.012, 0.248, 0, 0.012, 0)]))} material={once("tins", () => new THREE.MeshStandardMaterial({ roughness: 0.34, metalness: 0.75 }))} at={TINS} colours={["#d3a93a", "#c9ccc8", "#d3a93a", "#b2542c", "#c9ccc8"]} />
      <Garland />
      <Bulbs />
    </group>
  );
}
const CANS = [put(3.28, 0.18, 0.62), put(3.6, 0.18, 0.78, [0, 1, 0]), put(3.36, 0.18, 0.98, [0, 2, 0])];
const TINS = [put(1.72, 0.16, -1.2), put(1.98, 0.16, -1.16, [0, 0.1, 0]), put(1.84, 0.515, -1.18, [0, -0.08, 0]), put(2.14, 0.16, -0.86, [0, 0.2, 0]), put(2.14, 0.515, -0.86, [0, 0.1, 0])];

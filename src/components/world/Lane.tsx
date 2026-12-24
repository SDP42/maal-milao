"use client";

import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { packTexture } from "@/components/scene/packs";
import * as paint from "./paint";
import Scale from "./Scale";
import { useWorldState, type Bay, type Free, type Shot } from "./store";

const COUNTER_Y = 0.98;
const SCALE = 0.36;

/** `look` is what the camera watches, `from` its direction, and w/h the half-size that must fit. */
const SHOTS: Record<Shot, { look: [number, number, number]; from: [number, number, number]; w: number; h: number; dusk: number }> = {
  lane: { look: [0.5, 2.55, 0.4], from: [-0.8, -0.075, 1], w: 4.1, h: 3.3, dusk: 0 },
  tempo: { look: [4.5, 0.95, 3.1], from: [-0.75, 0.2, 1], w: 2.2, h: 1.35, dusk: 0 },
  count: { look: [-0.88, 1.52, -0.5], from: [-0.3, 0.16, 1], w: 0.75, h: 0.72, dusk: 0 },
  bill: { look: [0.3, 1.5, -0.5], from: [0.32, 0.16, 1], w: 0.75, h: 0.72, dusk: 0 },
  scale: { look: [-0.3, 1.5, -0.5], from: [-0.1, 0.14, 1], w: 1.4, h: 0.86, dusk: 0 },
  shelves: { look: [0, 1.72, -2.6], from: [0.16, 0.06, 1], w: 2.5, h: 1.25, dusk: 0 },
  door: { look: [1.35, 1.14, -0.2], from: [-0.22, 0.14, 1], w: 0.62, h: 0.5, dusk: 0 },
  night: { look: [0, 1.95, 0.2], from: [0.42, 0.02, 1], w: 3.9, h: 2.5, dusk: 1 },
  desk: { look: [0, 1.95, -0.4], from: [-0.14, 0.02, 1], w: 2.5, h: 1.35, dusk: 0.72 },
};

const mood = { dusk: 0 };

function Rig({ shot, free }: { shot: Shot; free: Free }) {
  const at = useRef<{ look: THREE.Vector3; eye: THREE.Vector3; dx: number; dy: number } | null>(null);
  const pointer = useThree((s) => s.pointer);
  useFrame(({ clock, camera, size }, raw) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const s = SHOTS[shot];
    const phone = size.width < 900;
    // The free part of the screen, in pixels.
    const panel = Math.min(560, size.width * 0.44);
    const box = phone
      ? free === "top" || free === "left" || free === "middle" ? { x: 0, y: 56, w: size.width, h: size.height * 0.42 - 56 } : { x: 0, y: 40, w: size.width, h: size.height * 0.58 }
      : free === "middle" ? { x: size.width * 0.24, y: 64, w: size.width * 0.52, h: size.height * 0.46 }
      : free === "left" || free === "top" ? { x: 0, y: 60, w: size.width - panel, h: size.height - 90 }
      : free === "right" ? { x: size.width * 0.32, y: 40, w: size.width * 0.68, h: size.height - 80 }
      : { x: 0, y: 40, w: size.width, h: size.height - 80 };
    const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const reach = Math.max(s.h / ((slope * box.h) / size.height), s.w / ((slope * box.w) / size.height));
    const look = new THREE.Vector3(...s.look);
    const t = clock.elapsedTime;
    const way = new THREE.Vector3(...s.from);
    way.x += Math.sin(t * 0.13) * 0.035 + pointer.x * 0.045;
    way.y += Math.sin(t * 0.1) * 0.012 + Math.max(-0.02, -pointer.y * 0.02);
    const eye = look.clone().add(way.normalize().multiplyScalar(reach));
    eye.y = Math.max(0.5, eye.y);
    const dx = size.width / 2 - (box.x + box.w / 2);
    const dy = size.height / 2 - (box.y + box.h / 2);
    const a = (at.current ??= { look: look.clone(), eye: eye.clone(), dx, dy });
    const ease = 1 - Math.exp(-Math.min(raw, 0.05) * 2.1);
    a.look.lerp(look, ease);
    a.eye.lerp(eye, ease);
    a.dx += (dx - a.dx) * ease;
    a.dy += (dy - a.dy) * ease;
    mood.dusk += (s.dusk - mood.dusk) * ease * 0.7;
    camera.position.copy(a.eye);
    camera.lookAt(a.look);
    camera.setViewOffset(size.width, size.height, a.dx, a.dy, size.width, size.height);
  });
  return null;
}

const skyShader = {
  uniforms: { dusk: { value: 0 } },
  vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: `uniform float dusk; varying vec3 p;
    void main(){
      float h = clamp(p.y, 0., 1.);
      float sun = pow(max(0., dot(normalize(p), normalize(vec3(.86,.16,-.48)))), 5.);
      vec3 day = mix(vec3(.93,.80,.64), vec3(.36,.56,.72), smoothstep(0., .55, h)) + sun * vec3(.22,.12,.02);
      vec3 night = mix(vec3(.60,.27,.20), vec3(.035,.05,.12), smoothstep(-.02, .42, h)) + sun * vec3(.35,.12,.02);
      gl_FragColor = vec4(mix(day, night, dusk), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const FOG_DAY = new THREE.Color("#dcc6a6");
const FOG_NIGHT = new THREE.Color("#3a2430");

function Light() {
  const sun = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.HemisphereLight>(null);
  const tube = useRef<THREE.PointLight>(null);
  const sky = useRef<THREE.ShaderMaterial>(null);
  useFrame(({ scene }) => {
    const d = mood.dusk;
    if (sun.current) sun.current.intensity = 3.6 * (1 - d) + 0.12;
    if (fill.current) fill.current.intensity = 1.05 * (1 - d) + 0.3;
    if (tube.current) tube.current.intensity = 7 + d * 16;
    if (sky.current) sky.current.uniforms.dusk.value = d;
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, d);
    scene.environmentIntensity = 0.55 * (1 - d) + 0.14;
  });
  return (
    <>
      <fog attach="fog" args={["#dcc6a6", 14, 58]} />
      <mesh scale={90} frustumCulled={false}><sphereGeometry args={[1, 32, 20]} /><shaderMaterial ref={sky} args={[skyShader]} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>
      <hemisphereLight ref={fill} args={["#cfe0ea", "#8a6a4c", 1]} />
      <directionalLight ref={sun} position={[-7, 8.5, 9]} color="#ffdcae" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={9} shadow-camera-bottom={-6} shadow-camera-far={32} shadow-bias={-0.0004} shadow-normalBias={0.025} />
      <pointLight ref={tube} position={[0, 2.75, -1.2]} color="#fff0cf" distance={9} decay={1.6} />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={1.4} color="#bcd4e4" position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={[30, 30, 1]} />
        <Lightformer intensity={5} color="#ffd9a0" position={[-9, 5, 8]} scale={[5, 5, 1]} target={[0, 1, 0]} />
        <Lightformer intensity={0.8} color="#c49a6c" position={[0, 0, 12]} scale={[24, 5, 1]} target={[0, 1, 0]} />
      </Environment>
    </>
  );
}

function Paint({ make, rough = 0.85, args }: { make: () => THREE.Texture; rough?: number; args?: THREE.MeshStandardMaterialParameters }) {
  const map = useMemo(() => make(), [make]);
  useEffect(() => () => map.dispose(), [map]);
  return <meshStandardMaterial map={map} roughness={rough} {...args} />;
}

const ROW = [
  { x: -11.6, w: 5.2, h: 3.6, wall: "#9fb8b4", door: "#6e4a34", z: 0.1 },
  { x: -5.9, w: 5.8, h: 6.1, wall: "#d8b98a", door: "#30577a", z: -0.15 },
  { x: 5.75, w: 5.6, h: 5.4, wall: "#a9c0c9", door: "#8d3a32", z: -0.05 },
  { x: 11.7, w: 6.0, h: 7.4, wall: "#dfcfae", door: "#4c6d58", z: 0.15 },
  { x: 18.0, w: 6.2, h: 4.8, wall: "#c98f76", door: "#54606e", z: -0.1 },
  { x: 24.6, w: 6.6, h: 6.8, wall: "#cfd4c4", door: "#7a5a2a", z: 0.2 },
  { x: 32.0, w: 8, h: 5.6, wall: "#b7a58e", door: "#30577a", z: 0 },
];

function House({ x, w, h, wall, door, z, seed }: (typeof ROW)[number] & { seed: number }) {
  const cols = Math.max(2, Math.round(w / 2));
  const rows = Math.max(1, Math.round((h - 0.2) / 3.1));
  const front = useMemo(() => () => paint.facade(wall, seed, cols, rows), [wall, seed, cols, rows]);
  const metal = useMemo(() => () => paint.shutter(door, seed), [door, seed]);
  const top = 3.2 + h;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, top / 2, -3]} castShadow receiveShadow><boxGeometry args={[w, top, 6]} /><meshStandardMaterial color={wall} roughness={0.95} /></mesh>
      <mesh position={[0, 3.2 + h / 2, 0.012]} receiveShadow><planeGeometry args={[w, h]} /><Paint make={front} rough={0.95} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[(s * w) / 4, 1.42, 0.05]} receiveShadow><boxGeometry args={[w / 2 - 0.5, 2.5, 0.06]} /><Paint make={metal} rough={0.55} args={{ metalness: 0.25 }} /></mesh>)}
      <mesh position={[0, 3.02, 0.42]} castShadow receiveShadow><boxGeometry args={[w, 0.12, 0.95]} /><meshStandardMaterial color="#b9ad98" roughness={0.95} /></mesh>
      {Array.from({ length: rows }, (_, r) => <mesh key={r} position={[0, 3.2 + ((r + 1) * h) / rows - (h / rows) * 0.13, 0.2]} castShadow><boxGeometry args={[w * 0.94, 0.07, 0.4]} /><meshStandardMaterial color="#cfc4b0" roughness={0.95} /></mesh>)}
      <mesh position={[0, top + 0.28, -0.1]} castShadow><boxGeometry args={[w + 0.1, 0.56, 0.16]} /><meshStandardMaterial color={wall} roughness={0.95} /></mesh>
      <mesh position={[w * 0.22, top + 0.75, -2]} castShadow><cylinderGeometry args={[0.62, 0.66, 1.3, 20]} /><meshStandardMaterial color="#23282a" roughness={0.6} /></mesh>
    </group>
  );
}

const bayAt = (i: number) => ({ x: i % 2 ? 1.2 : -1.2, y: 2.52 - Math.floor(i / 2) * 0.52 });
const COLS = 13;
const TOTAL = COLS * 4;
const dummy = new THREE.Object3D();

function ShelfBay({ bay, index, lit, font }: { bay: Bay; index: number; lit: boolean; font: string }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const map = useMemo(() => packTexture(bay.label, bay.color, false), [bay.label, bay.color]);
  const label = useMemo(() => paint.tag(bay.finished ? `${bay.label} khatam` : bay.label, bay.finished, font), [bay.label, bay.finished, font]);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => label.dispose(), [label]);
  const want = bay.finished ? 0 : Math.min(TOTAL, bay.pieces);
  const shown = useRef(0);
  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m || shown.current === want) return;
    shown.current = want > shown.current ? Math.min(want, shown.current + Math.max(0.5, delta * 34)) : Math.max(want, shown.current - Math.max(1, delta * 60));
    m.count = Math.ceil(shown.current);
    for (let i = 0; i < m.count; i++) {
      const col = i % COLS;
      const high = Math.floor(i / COLS) % 2;
      const deep = Math.floor(i / (COLS * 2));
      dummy.position.set((col - (COLS - 1) / 2) * 0.17, 0.1 + high * 0.196, 0.1 - deep * 0.12);
      dummy.rotation.set(0, (((i * 37) % 11) - 5) * 0.012, 0);
      dummy.scale.setScalar(Math.min(1, shown.current - i));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const { x, y } = bayAt(index);
  return (
    <group position={[x, y, -2.72]}>
      <instancedMesh ref={mesh} args={[undefined, undefined, TOTAL]} count={0} castShadow frustumCulled={false}><boxGeometry args={[0.15, 0.19, 0.09]} /><meshPhysicalMaterial map={map} roughness={0.38} clearcoat={0.5} /></instancedMesh>
      <mesh position={[-0.62, -0.04, 0.222]}><planeGeometry args={[0.92, 0.082]} /><meshStandardMaterial map={label} roughness={0.7} emissive="#ffb81c" emissiveIntensity={lit ? 0.7 : 0} /></mesh>
    </group>
  );
}

/** Glass jars, soap stacks and tins on the side walls. */
function Filler() {
  const jars = useRef<THREE.InstancedMesh>(null);
  const fills = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const colours = ["#c9682c", "#e6b13c", "#7d3b22", "#d8d0b8", "#8c9a3e", "#b23a3a"].map((c) => new THREE.Color(c));
    let i = 0;
    for (const side of [-1, 1]) for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) {
      dummy.position.set(side * 2.34, 1.07 + r * 0.52, -2.35 + k * 0.23);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      jars.current?.setMatrixAt(i, dummy.matrix);
      const full = 0.45 + ((i * 53) % 10) / 20;
      dummy.position.y += -0.14 + 0.14 * full;
      dummy.scale.set(0.88, full, 0.88);
      dummy.updateMatrix();
      fills.current?.setMatrixAt(i, dummy.matrix);
      fills.current?.setColorAt(i, colours[(i * 7 + r) % colours.length]);
      i++;
    }
    for (const m of [jars.current, fills.current]) if (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }, []);
  return (
    <>
      <instancedMesh ref={jars} args={[undefined, undefined, 72]}><cylinderGeometry args={[0.095, 0.095, 0.3, 16]} /><meshPhysicalMaterial color="#e8f4f0" transparent opacity={0.24} roughness={0.06} clearcoat={1} depthWrite={false} /></instancedMesh>
      <instancedMesh ref={fills} args={[undefined, undefined, 72]}><cylinderGeometry args={[0.095, 0.095, 0.28, 14]} /><meshStandardMaterial roughness={0.85} /></instancedMesh>
    </>
  );
}

/** Strips of sachets hanging in the doorway, moving a little in the air. */
function Sachets() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const strips = useMemo(() => [-2.25, -2.02, -1.8, 1.72, 1.95, 2.2].map((x, i) => ({ x, n: 8 + (i % 3) * 2, c: ["#d23b5a", "#2f8f6f", "#e8a21a", "#3f6fc4", "#b0452a", "#7b4fae"][i] })), []);
  const total = strips.reduce((n, s) => n + s.n, 0);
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
      dummy.position.set(s.x + sway, 2.72 - k * 0.125, 0.06 + sway);
      dummy.rotation.set(0.05, Math.sin(s.x * 9 + k) * 0.12 + sway * 4, sway);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i++, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[undefined, undefined, total]} castShadow frustumCulled={false}><boxGeometry args={[0.13, 0.118, 0.014]} /><Paint make={paint.sachet} rough={0.3} args={{ metalness: 0.15 }} /></instancedMesh>;
}

function Sack({ x, z, colour }: { x: number; z: number; colour: string }) {
  const body = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.25, 0], [0.31, 0.1], [0.3, 0.38], [0.26, 0.52], [0.29, 0.58], [0.25, 0.6], [0.23, 0.53]].map(([a, b]) => new THREE.Vector2(a, b)), 22), []);
  useEffect(() => () => body.dispose(), [body]);
  return (
    <group position={[x, 0.18, z]}>
      <mesh geometry={body} castShadow receiveShadow><meshStandardMaterial color="#b89a6a" roughness={1} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.6, 0]} castShadow><coneGeometry args={[0.23, 0.17, 22]} /><meshStandardMaterial color={colour} roughness={0.9} /></mesh>
    </group>
  );
}

const cloth = () => { const g = new THREE.PlaneGeometry(5.5, 1.75, 40, 10); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, Math.sin(p.getX(i) * 5.2) * 0.025 * (0.6 - y) - Math.cos((y / 1.75) * Math.PI) * 0.09); } g.computeVertexNormals(); return g; };
const plank = () => paint.wood();
const slab = () => { const t = paint.stone(); t.repeat.set(26, 1); return t; };
const greenShutter = () => paint.shutter("#1c6a5b", 9);
const upstairs = () => paint.facade("#c7d3c4", 21, 3, 1);

function Shop({ font }: { font: string }) {
  const { stacks, hasBill, bays, lit } = useWorldState();
  const drop = useRef<THREE.Group>(null);
  const tube = useRef<THREE.MeshStandardMaterial>(null);
  const sheet = useMemo(() => cloth(), []);
  useEffect(() => () => sheet.dispose(), [sheet]);
  const sign = useMemo(() => () => paint.signboard(font), [font]);
  const card = useMemo(() => () => paint.counterCard(font), [font]);
  useFrame(() => {
    // The shutter comes halfway down at closing time.
    if (drop.current) drop.current.scale.y = 0.03 + mood.dusk * 0.4;
    if (tube.current) tube.current.emissiveIntensity = 1.6 + mood.dusk * 2;
  });
  return (
    <group>
      {/* walls, floor, ceiling */}
      <mesh position={[0, 1.6, -3]} receiveShadow><boxGeometry args={[5.4, 3.2, 0.1]} /><meshStandardMaterial color="#d9cfb4" roughness={0.95} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 2.68, 1.6, -1.5]} receiveShadow castShadow><boxGeometry args={[0.2, 3.2, 3.1]} /><meshStandardMaterial color="#c7d3c4" roughness={0.95} /></mesh>)}
      <mesh position={[0, 0.08, -1.4]} receiveShadow><boxGeometry args={[5.3, 0.16, 3.1]} /><meshStandardMaterial color="#8c867a" roughness={0.7} /></mesh>
      <mesh position={[0, 3.16, -1.5]} castShadow><boxGeometry args={[5.4, 0.14, 3.1]} /><meshStandardMaterial color="#d9d3c4" roughness={0.95} /></mesh>
      {/* upstairs */}
      <mesh position={[0, 5.55, -3]} castShadow receiveShadow><boxGeometry args={[5.56, 3.3, 6]} /><meshStandardMaterial color="#c7d3c4" roughness={0.95} /></mesh>
      <mesh position={[0, 5.55, 0.012]} receiveShadow><planeGeometry args={[5.56, 3.3]} /><Paint make={upstairs} rough={0.95} /></mesh>
      <mesh position={[0, 7.3, 0.05]} castShadow><boxGeometry args={[5.7, 0.2, 0.5]} /><meshStandardMaterial color="#b9b7a6" roughness={0.95} /></mesh>
      {/* sign */}
      <group position={[0, 3.62, 0.2]} rotation={[0.07, 0, 0]}>
        <mesh castShadow><boxGeometry args={[5.3, 0.96, 0.08]} /><meshStandardMaterial color="#0a473d" roughness={0.6} /></mesh>
        <mesh position={[0, 0, 0.045]}><planeGeometry args={[5.22, 0.9]} /><Paint make={sign} rough={0.5} /></mesh>
      </group>
      {/* awning */}
      <group position={[0, 2.93, 0.78]} rotation={[-1.22, 0, 0]}><mesh geometry={sheet} castShadow receiveShadow><Paint make={paint.awning} rough={0.9} args={{ side: THREE.DoubleSide }} /></mesh></group>
      {[-2.6, 2.6].map((x) => <mesh key={x} position={[x, 1.44, 1.52]} castShadow><cylinderGeometry args={[0.025, 0.025, 2.55, 10]} /><meshStandardMaterial color="#8d948f" metalness={0.8} roughness={0.4} /></mesh>)}
      {/* shutter roll and the part that comes down */}
      <mesh position={[0, 3.0, -0.08]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.13, 5.1, 20]} /><meshStandardMaterial color="#17584b" roughness={0.5} metalness={0.3} /></mesh>
      <group ref={drop} position={[0, 3.0, -0.02]}><mesh position={[0, -1.4, 0]} castShadow><boxGeometry args={[5.1, 2.8, 0.03]} /><Paint make={greenShutter} rough={0.5} args={{ metalness: 0.3 }} /></mesh></group>
      {/* step */}
      <mesh position={[0, 0.09, 1.0]} receiveShadow castShadow><boxGeometry args={[60, 0.18, 2.0]} /><Paint make={slab} rough={0.75} /></mesh>
      {/* tube light */}
      <mesh position={[0, 2.98, -1.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 1.3, 12]} /><meshStandardMaterial ref={tube} color="#fff" emissive="#fff3d6" emissiveIntensity={2} toneMapped={false} /></mesh>
      {/* back shelves */}
      {[0, 1, 2, 3, 4].map((r) => <mesh key={r} position={[0, 2.5 - r * 0.52, -2.74]} receiveShadow castShadow><boxGeometry args={[4.95, 0.035, 0.42]} /><Paint make={plank} rough={0.6} /></mesh>)}
      {[-2.46, 0, 2.46].map((x) => <mesh key={x} position={[x, 1.7, -2.74]}><boxGeometry args={[0.045, 2.75, 0.42]} /><Paint make={plank} rough={0.6} /></mesh>)}
      {[-1, 1].map((s) => [0, 1, 2, 3].map((r) => <mesh key={`${s}${r}`} position={[s * 2.4, 0.9 + r * 0.52, -1.45]} receiveShadow><boxGeometry args={[0.32, 0.03, 2.2]} /><Paint make={plank} rough={0.6} /></mesh>))}
      {bays.slice(0, 8).map((b, i) => <ShelfBay key={b.id} bay={b} index={i} lit={lit === b.id} font={font} />)}
      <Filler />
      <Sachets />
      {/* counter */}
      <group position={[-0.3, 0, -0.5]}>
        <RoundedBox args={[3.3, 0.06, 0.82]} radius={0.02} position={[0, COUNTER_Y - 0.03, 0]} castShadow receiveShadow><Paint make={plank} rough={0.42} /></RoundedBox>
        <mesh position={[0, 0.55, 0.32]} castShadow receiveShadow><boxGeometry args={[3.2, 0.8, 0.05]} /><meshStandardMaterial color="#1a5a4d" roughness={0.6} /></mesh>
        {[-1, 0, 1].map((x) => <mesh key={x} position={[x * 1.04, 0.55, 0.348]}><boxGeometry args={[0.92, 0.62, 0.01]} /><meshStandardMaterial color="#216b5c" roughness={0.6} /></mesh>)}
        <group position={[0, COUNTER_Y, -0.02]} scale={SCALE}><Scale stacks={stacks} hasBill={hasBill} /></group>
        {/* the red bahi */}
        <mesh position={[-1.42, COUNTER_Y + 0.025, 0.16]} rotation={[0, 0.25, 0]} castShadow><boxGeometry args={[0.24, 0.045, 0.32]} /><meshStandardMaterial color="#b3172b" roughness={0.8} /></mesh>
      </group>
      {/* QR stand on a stool by the door */}
      <group position={[1.62, 0.18, 0.1]}>
        <mesh position={[0, 0.72, 0]} castShadow receiveShadow><cylinderGeometry args={[0.27, 0.27, 0.04, 28]} /><meshStandardMaterial color="#b3472f" roughness={0.5} /></mesh>
        {[0, 1, 2].map((k) => <mesh key={k} position={[Math.sin(k * 2.09) * 0.18, 0.36, Math.cos(k * 2.09) * 0.18]} castShadow><cylinderGeometry args={[0.02, 0.02, 0.7, 8]} /><meshStandardMaterial color="#8d948f" metalness={0.8} roughness={0.4} /></mesh>)}
        <group position={[-0.05, 0.98, 0]} rotation={[-0.14, 0.12, 0]}>
          <RoundedBox args={[0.31, 0.42, 0.02]} radius={0.01} castShadow><meshStandardMaterial color="#14211f" roughness={0.4} /></RoundedBox>
          <mesh position={[0, 0, 0.012]}><planeGeometry args={[0.285, 0.38]} /><Paint make={card} rough={0.35} /></mesh>
        </group>
      </group>
      <Sack x={-2.15} z={0.62} colour="#efe6cf" /><Sack x={-1.5} z={0.72} colour="#d99a2b" /><Sack x={-0.86} z={0.66} colour="#8a4a2a" />
    </group>
  );
}

const CARGO = [["Surf", "#1f5fd0"], ["Maggi", "#d99b06"], ["Parle-G", "#d95f22"]] as const;

function Carton({ kind, at, size = 0.42, turn = 0 }: { kind: number; at: [number, number, number]; size?: number; turn?: number }) {
  const [label, colour] = CARGO[kind];
  const make = useMemo(() => () => paint.carton(label, colour), [label, colour]);
  return <mesh position={at} rotation={[0, turn, 0]} castShadow receiveShadow><boxGeometry args={[size * 1.15, size, size]} /><Paint make={make} rough={0.92} /></mesh>;
}

/** A small goods tempo, parked nose towards the shop. */
function Tempo() {
  const root = useRef<THREE.Group>(null);
  const cab = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(1.25, 0); s.lineTo(1.25, 0.75); s.lineTo(1.0, 1.42); s.lineTo(0.0, 1.46); s.lineTo(0, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 1.36, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4 });
  }, []);
  useEffect(() => () => cab.dispose(), [cab]);
  useFrame((_, delta) => {
    // It drives in once, when the lane first opens.
    if (root.current && root.current.position.x > 4.4) root.current.position.x += (4.38 - root.current.position.x) * Math.min(0.06, delta * 1.25);
  });
  const body = <meshPhysicalMaterial color="#f0c23a" roughness={0.36} clearcoat={0.6} />;
  return (
    <group ref={root} position={[15, 0, 3.35]} rotation={[0, Math.PI, 0]}>
      <group position={[0.7, 0.42, -0.68]}>
        <mesh geometry={cab} castShadow receiveShadow>{body}</mesh>
        <mesh position={[1.2, 1.1, 0.68]} rotation={[0, Math.PI / 2, 0]}><group rotation={[-0.357, 0, 0]}><mesh><planeGeometry args={[1.22, 0.56]} /><meshPhysicalMaterial color="#1c2a2e" roughness={0.08} clearcoat={1} side={THREE.DoubleSide} /></mesh></group></mesh>
        {[-0.056, 1.416].map((z) => <mesh key={z} position={[0.5, 1.03, z]}><planeGeometry args={[0.72, 0.5]} /><meshPhysicalMaterial color="#1c2a2e" roughness={0.08} clearcoat={1} side={THREE.DoubleSide} /></mesh>)}
        {[0.17, 1.19].map((z) => <group key={z} position={[1.305, 0.44, z]} rotation={[0, 0, Math.PI / 2]}>
          <mesh><cylinderGeometry args={[0.115, 0.115, 0.03, 28]} /><meshStandardMaterial color="#5a605e" metalness={0.9} roughness={0.3} /></mesh>
          <mesh position={[0, -0.012, 0]}><cylinderGeometry args={[0.088, 0.088, 0.03, 28]} /><meshStandardMaterial color="#f3ead0" emissive="#ffe9b0" emissiveIntensity={0.25} roughness={0.15} /></mesh>
        </group>)}
        {[0, 1, 2].map((k) => <mesh key={k} position={[1.305, 0.38 + k * 0.06, 0.68]}><boxGeometry args={[0.02, 0.025, 0.62]} /><meshStandardMaterial color="#2a2f30" roughness={0.5} /></mesh>)}
        {[-0.14, 1.5].map((z) => <group key={z} position={[1.02, 1.0, z]}><mesh castShadow><boxGeometry args={[0.05, 0.22, 0.12]} /><meshStandardMaterial color="#1f2424" roughness={0.5} /></mesh></group>)}
        {[-0.054, 1.414].map((z) => <mesh key={z} position={[0.5, 0.42, z]}><boxGeometry args={[0.8, 0.014, 0.008]} /><meshStandardMaterial color="#8a6a10" /></mesh>)}
        <mesh position={[1.32, 0.1, 0.68]} castShadow><boxGeometry args={[0.1, 0.14, 1.42]} /><meshStandardMaterial color="#2a2f30" roughness={0.6} /></mesh>
      </group>
      <mesh position={[-0.65, 0.5, 0]} castShadow receiveShadow><boxGeometry args={[2.6, 0.1, 1.5]} /><meshStandardMaterial color="#3a3f3f" roughness={0.7} /></mesh>
      {[-0.74, 0.74].map((z) => <mesh key={z} position={[-0.65, 0.76, z]} castShadow receiveShadow><boxGeometry args={[2.6, 0.44, 0.05]} />{body}</mesh>)}
      {[-0.768, 0.768].map((z) => <mesh key={z} position={[-0.65, 0.76, z]}><boxGeometry args={[2.5, 0.1, 0.01]} /><meshStandardMaterial color="#b3172b" roughness={0.6} /></mesh>)}
      <mesh position={[-1.95, 0.76, 0]} castShadow><boxGeometry args={[0.05, 0.44, 1.5]} />{body}</mesh>
      {[[1.4, 0.72], [1.4, -0.72], [-1.15, 0.72], [-1.15, -0.72]].map(([x, z]) => <group key={`${x}${z}`} position={[x, 0.3, z]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh castShadow><cylinderGeometry args={[0.3, 0.3, 0.2, 30]} /><meshStandardMaterial color="#1b1d1d" roughness={0.9} /></mesh>
        <mesh><cylinderGeometry args={[0.16, 0.16, 0.215, 20]} /><meshStandardMaterial color="#c9cdc8" metalness={0.7} roughness={0.4} /></mesh>
      </group>)}
      {Array.from({ length: 5 }, (_, i) => [0.4, -0.05, -0.45].map((z, k) => <Carton key={`${i}${k}`} kind={(i + k) % 3} at={[-1.65 + i * 0.5, 0.77, z]} />))}
      {Array.from({ length: 3 }, (_, i) => [0.3, -0.25].map((z, k) => <Carton key={`t${i}${k}`} kind={(i * 2 + k) % 3} at={[-1.4 + i * 0.52, 1.19, z]} turn={i * 0.05} />))}
    </group>
  );
}

function Wires() {
  const lines = useMemo(() => [0, 1, 2, 3, 4].map((i) => {
    const y = 6.3 - i * 0.24;
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-20, y + 0.4, 2.3), new THREE.Vector3(-6, y - 0.65 - i * 0.06, 2.35), new THREE.Vector3(8.5, y, 2.4), new THREE.Vector3(18, y - 0.7, 2.4), new THREE.Vector3(30, y, 2.4)]);
    return new THREE.TubeGeometry(curve, 60, 0.012, 5);
  }), []);
  useEffect(() => () => lines.forEach((l) => l.dispose()), [lines]);
  return (
    <group>
      {lines.map((g, i) => <mesh key={i} geometry={g} castShadow><meshStandardMaterial color="#1c1c1c" roughness={0.8} /></mesh>)}
      <mesh position={[8.5, 3.4, 2.4]} castShadow><cylinderGeometry args={[0.09, 0.13, 6.9, 12]} /><meshStandardMaterial color="#8c8a82" roughness={0.9} /></mesh>
      <mesh position={[8.5, 6.2, 2.4]} castShadow><boxGeometry args={[0.1, 0.1, 1.3]} /><meshStandardMaterial color="#6b5a48" roughness={0.9} /></mesh>
    </group>
  );
}

function Street() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[10, 0, 8]} receiveShadow><planeGeometry args={[90, 34]} /><Paint make={paint.road} rough={0.92} /></mesh>
      {ROW.map((r, i) => <House key={r.x} {...r} seed={i + 2} />)}
      <group position={[38, 0, 5]} rotation={[0, -Math.PI / 2, 0]}><House x={0} w={14} h={6} wall="#c9b28e" door="#4c6d58" z={0} seed={14} /></group>
      <group position={[21, 0, 9]} rotation={[0, Math.PI, 0]}><House x={0} w={16} h={5.4} wall="#c2a98a" door="#30577a" z={0} seed={15} /></group>
      <Wires />
      <Carton kind={0} at={[2.35, 0.4, 1.2]} turn={0.3} /><Carton kind={1} at={[2.92, 0.4, 1.12]} turn={-0.1} /><Carton kind={2} at={[2.6, 0.81, 1.15]} turn={0.12} size={0.38} />
    </group>
  );
}

export default function Lane() {
  const { shot, free, on } = useWorldState();
  const font = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue("--font-sign").trim() || "sans-serif", []);
  const phone = innerWidth < 900;
  return (
    <Canvas shadows={phone ? "basic" : "percentage"} dpr={[1, phone ? 1.4 : 1.6]} frameloop={on ? "always" : "never"} camera={{ fov: 30, near: 0.1, far: 120, position: [-6, 2.2, 9] }} gl={{ antialias: true, powerPreference: "high-performance" }} eventSource={document.documentElement} eventPrefix="client" style={{ pointerEvents: "none" }}>
      <Light />
      <Street />
      <Shop font={font} />
      <Tempo />
      <Rig shot={shot} free={free} />
    </Canvas>
  );
}

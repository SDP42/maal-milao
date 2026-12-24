"use client";

import { ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MAX_DRAWN, PACK, packTexture, slot, targetTilt, type Stack } from "./packs";

const ARM = 1.62;
const BEAM_Y = 2.75;
const DROP = 1.95;
const TRAY_W = 3.02;
const dummy = new THREE.Object3D();

function Brass({ rough = 0.24 }: { rough?: number }) {
  return <meshStandardMaterial color="#d9a441" metalness={1} roughness={rough} />;
}

function Packs({ stack, group, groups, paper }: { stack: Stack; group: number; groups: number; paper: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const ages = useRef<number[]>([]);
  const want = Math.min(MAX_DRAWN, Math.max(0, Math.round(paper ? stack.billed : stack.counted)));
  const texture = useMemo(() => packTexture(stack.label, stack.color, paper), [stack.label, stack.color, paper]);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const list = ages.current;
    // New packs start a little later than the one before, so they rain down.
    while (list.length < want) list.push(-(list.length % 20) * 0.035);
    if (list.length > want) list.length = want;
    let moving = m.count !== want;
    m.count = want;
    for (let i = 0; i < want; i++) {
      if (list[i] >= 1 && !moving) continue;
      moving = true;
      list[i] = Math.min(1, list[i] + Math.min(delta, 0.05) * 1.9);
      const t = Math.max(0, list[i]);
      const fall = (1 - t) ** 2 * 2.2;
      const bounce = t > 0.75 ? Math.sin((t - 0.75) * 4 * Math.PI) * 0.03 : 0;
      dummy.position.copy(slot(i, group, groups));
      dummy.position.y += fall + bounce;
      dummy.rotation.set(0, ((i * 37) % 11 - 5) * 0.006, (1 - t) * 0.7);
      dummy.scale.setScalar(t === 0 ? 0.0001 : 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    if (moving) m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_DRAWN]} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry args={[PACK.w, PACK.h, PACK.d]} />
      <meshPhysicalMaterial map={texture} roughness={paper ? 0.95 : 0.34} clearcoat={paper ? 0 : 0.55} clearcoatRoughness={0.3} />
    </instancedMesh>
  );
}

/** Empty outlines where billed packs should have been. */
function Missing({ stack, group, groups }: { stack: Stack; group: number; groups: number }) {
  const root = useRef<THREE.Group>(null);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(PACK.w * 1.04, PACK.h * 1.04, PACK.d * 1.1)), []);
  useEffect(() => () => edges.dispose(), [edges]);
  const from = Math.min(MAX_DRAWN, stack.counted);
  const to = Math.min(MAX_DRAWN, stack.billed);
  useFrame(({ clock }) => {
    if (!root.current) return;
    root.current.position.y = 0.34 + Math.sin(clock.elapsedTime * 2.2) * 0.05;
  });
  return (
    <group ref={root}>
      {Array.from({ length: Math.max(0, to - from) }, (_, i) => (
        <group key={i} position={slot(from + i, group, groups)}>
          <lineSegments geometry={edges}><lineBasicMaterial color="#ff2f7d" toneMapped={false} /></lineSegments>
          <mesh>
            <boxGeometry args={[PACK.w, PACK.h, PACK.d]} />
            <meshBasicMaterial color="#ff2f7d" transparent opacity={0.42} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Tray({ children }: { children: React.ReactNode }) {
  const corners: [number, number][] = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  return (
    <group position={[0, -DROP, 0]}>
      {corners.map(([x, z]) => {
        const end = new THREE.Vector3((x * TRAY_W) / 2.1, 0, z * 0.42);
        const top = new THREE.Vector3(0, DROP - 0.06, 0);
        const middle = end.clone().add(top).multiplyScalar(0.5);
        const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(end).normalize());
        return (
          <mesh key={`${x}${z}`} position={middle} quaternion={turn}>
            <cylinderGeometry args={[0.011, 0.011, end.distanceTo(top), 6]} /><Brass />
          </mesh>
        );
      })}
      <RoundedBox args={[TRAY_W, 0.075, 0.96]} radius={0.035} position={[0, -0.04, 0]} castShadow receiveShadow><Brass rough={0.32} /></RoundedBox>
      {children}
    </group>
  );
}

function Scale({ stacks, hasBill }: { stacks: Stack[]; hasBill: boolean }) {
  const beam = useRef<THREE.Group>(null);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const motion = useRef({ angle: 0, speed: 0 });
  const target = targetTilt(stacks, hasBill);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.03);
    const m = motion.current;
    m.speed += ((target - m.angle) * 26 - m.speed * 3.1) * dt;
    m.angle += m.speed * dt;
    if (!beam.current || !left.current || !right.current) return;
    beam.current.rotation.z = m.angle;
    const x = Math.cos(m.angle) * ARM;
    const y = Math.sin(m.angle) * ARM;
    left.current.position.set(-x, BEAM_Y - y, 0);
    right.current.position.set(x, BEAM_Y + y, 0);
    left.current.rotation.z = right.current.rotation.z = -m.speed * 0.05;
  });

  return (
    <group>
      <mesh position={[0, 1.45, -0.72]} castShadow><cylinderGeometry args={[0.055, 0.09, 2.9, 24]} /><Brass /></mesh>
      <mesh position={[0, 0.06, -0.72]} castShadow><cylinderGeometry args={[0.42, 0.52, 0.12, 40]} /><Brass rough={0.35} /></mesh>
      <mesh position={[0, BEAM_Y, -0.36]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.045, 0.045, 0.78, 20]} /><Brass /></mesh>
      <mesh position={[0, 3.0, -0.72]}><sphereGeometry args={[0.11, 28, 20]} /><Brass /></mesh>
      <group ref={beam} position={[0, BEAM_Y, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.034, 0.034, ARM * 2 + 0.08, 20]} /><Brass /></mesh>
        <mesh position={[0, 0.2, 0]}><coneGeometry args={[0.04, 0.42, 16]} /><meshStandardMaterial color="#e6286a" roughness={0.4} /></mesh>
        {[-ARM, ARM].map((x) => <mesh key={x} position={[x, 0, 0]}><sphereGeometry args={[0.065, 20, 16]} /><Brass /></mesh>)}
      </group>
      <group ref={left}><Tray>
        {stacks.map((s, i) => <Packs key={s.id} stack={s} group={i} groups={stacks.length} paper={false} />)}
        {hasBill && stacks.map((s, i) => <Missing key={s.id} stack={s} group={i} groups={stacks.length} />)}
      </Tray></group>
      <group ref={right}><Tray>
        {hasBill && stacks.map((s, i) => <Packs key={s.id} stack={s} group={i} groups={stacks.length} paper />)}
      </Tray></group>
    </group>
  );
}

/** Shelves of plain jars and boxes, so the scale stands inside a shop. */
function Shop() {
  const goods = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = goods.current;
    if (!m) return;
    const d = new THREE.Object3D();
    const colours = ["#c4472f", "#e9a820", "#2d7a5f", "#f3e3bd", "#315d9b", "#b8396b", "#efe9da"].map((c) => new THREE.Color(c));
    let i = 0;
    for (let shelf = 0; shelf < 4; shelf++) for (let k = 0; k < 34; k++) {
      const seed = Math.abs(Math.sin(shelf * 71.3 + k * 12.9) * 43758.5) % 1;
      const h = 0.4 + seed * 0.38;
      d.position.set(-6.6 + k * 0.4, 0.5 + shelf * 1.15 + h / 2, -3.1);
      d.scale.set(0.3 + seed * 0.06, h, 0.3);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
      m.setColorAt(i++, colours[Math.floor(seed * 97) % colours.length]);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  return (
    <group>
      <mesh position={[0, 2.4, -3.45]} receiveShadow><planeGeometry args={[18, 9]} /><meshStandardMaterial color="#0f5c50" roughness={0.9} /></mesh>
      {[0, 1, 2, 3].map((n) => (
        <mesh key={n} position={[0, 0.45 + n * 1.15, -3.1]} receiveShadow><boxGeometry args={[14.4, 0.07, 0.6]} /><meshStandardMaterial color="#7d4a26" roughness={0.7} /></mesh>
      ))}
      <instancedMesh ref={goods} args={[undefined, undefined, 136]}><cylinderGeometry args={[0.5, 0.5, 1, 14]} /><meshStandardMaterial color="#a9a196" roughness={0.42} /></instancedMesh>
      <RoundedBox args={[13, 0.34, 3.1]} radius={0.05} position={[0, -0.17, 0]} receiveShadow><meshStandardMaterial color="#8a4d27" roughness={0.48} /></RoundedBox>
      <mesh position={[0, -1.2, 1.5]}><boxGeometry args={[13, 1.8, 0.08]} /><meshStandardMaterial color="#0b3f38" roughness={0.75} /></mesh>
    </group>
  );
}

function Camera({ focus }: { focus: "all" | "count" | "bill" }) {
  const look = useRef(new THREE.Vector3(0, 1.5, 0));
  useFrame(({ clock, camera, size, scene }, delta) => {
    const slope = Math.tan((19 * Math.PI) / 180);
    const x = focus === "count" ? -ARM : focus === "bill" ? ARM : 0;
    // Step back until the wanted part fits both the width and the height.
    const across = (focus === "all" ? 3.35 : 1.85) / (slope * (size.width / size.height));
    const distance = THREE.MathUtils.clamp(Math.max(across, focus === "all" ? 5.6 : 4.9), 4.9, 17);
    const ease = 1 - Math.exp(-delta * 2.4);
    camera.position.lerp(new THREE.Vector3(x * 0.75 + Math.sin(clock.elapsedTime * 0.25) * 0.3, 2 + distance * 0.13, distance), ease);
    look.current.lerp(new THREE.Vector3(x, focus === "all" ? 1.5 : 1.35, 0), ease);
    camera.lookAt(look.current);
    if (scene.fog instanceof THREE.Fog) { scene.fog.near = camera.position.z + 1.5; scene.fog.far = camera.position.z + 7.5; }
  });
  return null;
}

export interface TaraazuProps { stacks: Stack[]; hasBill: boolean; focus?: "all" | "count" | "bill"; paused?: boolean }

export default function Taraazu({ stacks, hasBill, focus = "all", paused = false }: TaraazuProps) {
  return (
    <Canvas shadows dpr={[1, 1.75]} frameloop={paused ? "never" : "always"} camera={{ position: [0, 3, 9], fov: 38 }} gl={{ antialias: true, powerPreference: "high-performance" }} aria-hidden>
      <color attach="background" args={["#0c3b35"]} />
      <fog attach="fog" args={["#0c3b35", 11, 24]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4.5, 7, 5]} intensity={2.3} color="#ffe2b0" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-5} shadow-camera-right={5} shadow-camera-top={5} shadow-camera-bottom={-3} shadow-bias={-0.0004} />
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={3.2} color="#fff1d0" position={[0, 5, 4]} scale={[9, 2, 1]} />
        <Lightformer intensity={2} color="#ffc56b" position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[5, 3, 1]} />
        <Lightformer intensity={1.1} color="#7fd8c5" position={[6, 1, 1]} rotation-y={-Math.PI / 2} scale={[5, 3, 1]} />
      </Environment>
      <Shop />
      <Scale stacks={stacks} hasBill={hasBill} />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.5} scale={9} blur={2.4} far={3} frames={paused ? 1 : Infinity} resolution={256} />
      <Camera focus={focus} />
    </Canvas>
  );
}

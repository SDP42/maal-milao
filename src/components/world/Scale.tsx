"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MAX_DRAWN, PACK, packShape, packTexture, slot, targetTilt, type Stack } from "@/components/scene/packs";
import { box, lathe, Many, merge, useShape } from "./shapes";
import * as stuff from "./stuff";
import { once } from "./stuff";

const ARM = 1.62;
const BEAM_Y = 2.75;
const DROP = 1.95;
const TRAY = { w: 3.02, d: 0.96 };
const dummy = new THREE.Object3D();

function Packs({ stack, group, groups, paper }: { stack: Stack; group: number; groups: number; paper: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const ages = useRef<number[]>([]);
  const want = Math.min(MAX_DRAWN, Math.max(0, Math.round(paper ? stack.billed : stack.counted)));
  const shape = paper ? "box" : stack.shape ?? "box";
  const pack = useMemo(() => packShape(shape, PACK.w, PACK.h, PACK.d, innerWidth >= 900), [shape]);
  const cover = useMemo(() => new THREE.MeshPhysicalMaterial({
    map: packTexture(stack.label, stack.color, paper, shape), normalMap: shape === "pouch" ? stuff.film() : null, normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: paper ? 0.95 : shape === "box" ? 0.42 : 0.27, clearcoat: paper ? 0 : shape === "box" ? 0.3 : 0.75, clearcoatRoughness: 0.22,
  }), [stack.label, stack.color, paper, shape]);
  useEffect(() => () => pack.dispose(), [pack]);
  useEffect(() => () => { cover.map?.dispose(); cover.dispose(); }, [cover]);
  // A new shape or label draws every pack again.
  const drawn = useRef<THREE.BufferGeometry | null>(null);

  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    const list = ages.current;
    // New packs start a little later than the one before, so they rain down.
    while (list.length < want) list.push(-(list.length % 20) * 0.035);
    if (list.length > want) list.length = want;
    let moving = m.count !== want || drawn.current !== m.geometry;
    drawn.current = m.geometry;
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
      dummy.rotation.set((1 - t) * -0.5, ((i * 37) % 11 - 5) * 0.014, (1 - t) * 0.7 + (((i * 23) % 9) - 4) * 0.004);
      dummy.scale.setScalar(t === 0 ? 0.0001 : 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    if (moving) m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[pack, cover, MAX_DRAWN]} castShadow receiveShadow frustumCulled={false} />;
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
          <lineSegments geometry={edges}><lineBasicMaterial color="#ff2440" toneMapped={false} /></lineSegments>
          <mesh>
            <boxGeometry args={[PACK.w, PACK.h, PACK.d]} />
            <meshBasicMaterial color="#ff2440" transparent opacity={0.42} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const pan = () => { const { w, d } = TRAY; return merge([box(w, 0.03, d, 0, -0.03, 0), ...[-1, 1].flatMap((s) => [box(w + 0.03, 0.085, 0.028, 0, 0.0, (s * d) / 2), box(0.028, 0.085, d, (s * w) / 2, 0.0, 0)]), ...[-1, 1].flatMap((s) => [new THREE.CylinderGeometry(0.022, 0.022, w + 0.05, 10).rotateZ(Math.PI / 2).translate(0, 0.045, (s * d) / 2), new THREE.CylinderGeometry(0.022, 0.022, d + 0.02, 10).rotateX(Math.PI / 2).translate((s * w) / 2, 0.045, 0)])]); };
const link = () => new THREE.TorusGeometry(0.026, 0.0068, 5, 10).scale(1, 1.55, 1);

/** Four chains from the hook down to the corners of the tray. */
const CHAINS = ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).flatMap(([x, z]) => {
  const end = new THREE.Vector3((x * TRAY.w) / 2.04, 0.05, z * 0.46);
  const top = new THREE.Vector3(0, DROP - 0.06, 0);
  const n = Math.round(end.distanceTo(top) / 0.062);
  const along = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(end).normalize());
  return Array.from({ length: n }, (_, i) => new THREE.Matrix4().compose(end.clone().lerp(top, (i + 0.5) / n), along.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i % 2) * (Math.PI / 2))), new THREE.Vector3(1, 1, 1)));
});

function Tray({ children }: { children: React.ReactNode }) {
  return (
    <group position={[0, -DROP, 0]}>
      <Many geometry={once("link", link)} material={stuff.brass(0.3)} at={CHAINS} />
      <mesh position={[0, DROP - 0.03, 0]} material={stuff.brass()} castShadow><torusGeometry args={[0.055, 0.013, 8, 24]} /></mesh>
      <mesh geometry={once("pan", pan)} material={stuff.brass(0.34)} castShadow receiveShadow />
      {children}
    </group>
  );
}

const post = () => lathe([[0, 0], [0.5, 0], [0.52, 0.03], [0.5, 0.07], [0.42, 0.1], [0.36, 0.11], [0.2, 0.15], [0.11, 0.24], [0.085, 0.36], [0.12, 0.42], [0.085, 0.48], [0.062, 0.7], [0.055, 2.5], [0.085, 2.58], [0.07, 2.66], [0.06, 2.9], [0.1, 2.96], [0.12, 3.05], [0.1, 3.14], [0.03, 3.2], [0.02, 3.3], [0, 3.32]], 36);
const beamShape = () => lathe([[0, -ARM - 0.06], [0.03, -ARM - 0.05], [0.045, -ARM], [0.026, -ARM + 0.08], [0.03, -0.9], [0.046, -0.3], [0.075, -0.12], [0.085, 0], [0.075, 0.12], [0.046, 0.3], [0.03, 0.9], [0.026, ARM - 0.08], [0.045, ARM], [0.03, ARM + 0.05], [0, ARM + 0.06]], 24).rotateZ(Math.PI / 2);

export default function Scale({ stacks, hasBill }: { stacks: Stack[]; hasBill: boolean }) {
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
      <mesh position={[0, 0, -0.72]} geometry={useShape(post)} material={stuff.brass(0.22)} castShadow receiveShadow />
      <mesh position={[0, BEAM_Y, -0.36]} rotation={[Math.PI / 2, 0, 0]} material={stuff.brass()}><cylinderGeometry args={[0.04, 0.04, 0.78, 20]} /></mesh>
      <group ref={beam} position={[0, BEAM_Y, 0]}>
        <mesh geometry={useShape(beamShape)} material={stuff.brass(0.22)} castShadow />
        <mesh position={[0, 0.24, 0]} material={once("pointer", () => new THREE.MeshStandardMaterial({ color: "#e6286a", roughness: 0.35 }))}><coneGeometry args={[0.03, 0.44, 16]} /></mesh>
        <mesh position={[0, 0, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={stuff.brass(0.3)}><cylinderGeometry args={[0.075, 0.075, 0.03, 28]} /></mesh>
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

"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MAX_DRAWN, PACK, packTexture, slot, targetTilt, type Stack } from "@/components/scene/packs";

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

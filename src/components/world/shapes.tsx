import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type V3 = [number, number, number];
export const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const merge = (parts: THREE.BufferGeometry[]) => { const g = mergeGeometries(parts); parts.forEach((p) => p.dispose()); return g; };
/** A straight tube from one point to another. */
export function rod(a: V3, b: V3, r: number, sides = 8): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
export const lathe = (points: [number, number][], sides = 28) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
export const put = (x: number, y: number, z: number, turn: V3 = [0, 0, 0], size: number | V3 = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));

/** Many copies of one shape, drawn in one go. */
export function Many({ geometry, material, at, colours, cast = true, receive = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; at: THREE.Matrix4[]; colours?: string[]; cast?: boolean; receive?: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    at.forEach((x, i) => m.setMatrixAt(i, x));
    const paint = new THREE.Color();
    colours?.forEach((c, i) => m.setColorAt(i, paint.set(c)));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [at, colours]);
  return <instancedMesh ref={mesh} args={[geometry, material, at.length]} castShadow={cast} receiveShadow={receive} />;
}

/** Keeps a shape made in code for as long as it is on screen. */
export function useShape(make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const g = useMemo(() => make(), [make]);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

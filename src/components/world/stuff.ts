import * as THREE from "three";
import * as paint from "./paint";
import type { Surface } from "./surface";

/** One material for each real substance, made once and shared by everything built from it. */
const made = new Map<string, unknown>();
export function once<T>(key: string, make: () => T): T {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as T;
}

/** How dark it is outside, 0 to 1, and how far the camera has come in. Written by the camera, read by the lights. */
export const mood = { dusk: 0, near: 0, focus: 9 };

/** Under a roof the sky gives less light. This dims only that, never the sun or the tube light. */
const roof = () => once("roof", () => { const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; });
export function indoors<M extends THREE.MeshStandardMaterial>(m: M, by = 0.72): M {
  m.aoMap = roof();
  m.aoMapIntensity = by;
  return m;
}

type Extra = THREE.MeshPhysicalMaterialParameters & { bump?: number };
export function skin(s: Surface, { bump = 1, ...extra }: Extra = {}) {
  const shiny = extra.clearcoat !== undefined;
  const m = shiny ? new THREE.MeshPhysicalMaterial({ ...s, roughness: 1, ...extra }) : new THREE.MeshStandardMaterial({ ...s, roughness: 1, ...extra });
  if (s.normalMap) m.normalScale.set(bump, bump);
  return m;
}

const plain = (key: string, p: THREE.MeshStandardMaterialParameters) => once(key, () => new THREE.MeshStandardMaterial(p));

export const wall = (colour: string, across: number, up: number, shift: number) =>
  once(`wall${colour}${across.toFixed(1)}${up.toFixed(1)}${shift}`, () => skin(paint.cut(once("plaster", paint.plaster), across, up, shift), { color: colour, bump: 0.85 }));
export const steel = (colour: string) => once(`steel${colour}`, () => skin(once("shutter", paint.shutter), { color: colour, metalness: 0.35 }));
export const cement = (colour = "#ffffff") => once(`cement${colour}`, () => skin(once("cement", paint.cement), { color: colour }));
/** Shelf planks: the grain repeats along the length. */
export const wood = () => once("wood", () => { const s = paint.wood(); for (const t of [s.map, s.normalMap!, s.roughnessMap!]) t.repeat.set(3, 0.4); return indoors(skin(s, { bump: 0.9 }), 0.6); });
export const counter = () => once("counter", () => skin(paint.wood("#80492a", 92), { clearcoat: 0.35, clearcoatRoughness: 0.35 }));
export const oldWood = (colour: string) => once(`old${colour}`, () => skin(once("pale wood", () => paint.wood("#d8d0c4", 190)), { color: colour }));
export const burlap = () => once("burlap", () => skin(paint.burlap(), { side: THREE.DoubleSide }));
export const grain = (colour: string) => once(`grain${colour}`, () => skin(once("grain", paint.grain), { color: colour }));
export const film = () => once("film", paint.foil);
export const pipe = () => plain("pipe", { color: "#9aa09b", metalness: 0.75, roughness: 0.42 });
export const black = () => plain("black", { color: "#1d1f1f", roughness: 0.78 });
export const rubber = () => plain("rubber", { color: "#171818", roughness: 0.94 });
export const brass = (rough = 0.24) => plain(`brass${rough}`, { color: "#d6a043", metalness: 1, roughness: rough });
export const chrome = () => plain("chrome", { color: "#d4d8d6", metalness: 1, roughness: 0.2 });
export const paper = (key: string, map: () => THREE.Texture) => once(key, () => new THREE.MeshStandardMaterial({ map: map(), roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
/** Dirt and shade laid on a surface. It takes the light of whatever it lies on. */
export const stain = (key: string, map: () => THREE.Texture, opacity = 1) => once(key, () => new THREE.MeshBasicMaterial({ map: map(), transparent: true, opacity, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: true }));

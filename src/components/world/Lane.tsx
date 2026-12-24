"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import Finish from "./Finish";
import Shop from "./Shop";
import { setWorld, useWorldState, walk, type Free, type Shot } from "./store";
import Street from "./Street";
import { mood } from "./stuff";
import { decal, dice } from "./surface";
import Tempo, { Cartons } from "./Tempo";

/** `look` is what the camera watches, `from` its direction, w/h the half-size that must fit, `blur` how soft the rest is. */
interface Place { look: [number, number, number]; from: [number, number, number]; w: number; h: number; dusk: number; blur: number }
const SHOTS: Record<Shot, Place> = {
  lane: { look: [0.5, 2.55, 0.4], from: [-0.8, -0.075, 1], w: 4.1, h: 3.3, dusk: 0, blur: 0 },
  tempo: { look: [4.5, 0.95, 3.1], from: [-0.75, 0.2, 1], w: 2.2, h: 1.35, dusk: 0, blur: 0.55 },
  count: { look: [-0.88, 1.52, -0.5], from: [-0.3, 0.16, 1], w: 0.75, h: 0.72, dusk: 0, blur: 1 },
  bill: { look: [0.3, 1.5, -0.5], from: [0.32, 0.16, 1], w: 0.75, h: 0.72, dusk: 0, blur: 1 },
  scale: { look: [-0.3, 1.5, -0.5], from: [-0.1, 0.14, 1], w: 1.4, h: 0.86, dusk: 0, blur: 0.9 },
  shelves: { look: [0, 1.72, -2.6], from: [0.16, 0.06, 1], w: 2.5, h: 1.25, dusk: 0, blur: 0.35 },
  door: { look: [1.35, 1.14, -0.2], from: [-0.22, 0.14, 1], w: 0.62, h: 0.5, dusk: 0, blur: 1 },
  night: { look: [0, 1.95, 0.2], from: [0.42, 0.02, 1], w: 3.9, h: 2.5, dusk: 1, blur: 0 },
  desk: { look: [0, 1.95, -0.4], from: [-0.14, 0.02, 1], w: 2.5, h: 1.35, dusk: 0.72, blur: 0.25 },
};

interface Pose { look: THREE.Vector3; eye: THREE.Vector3; dx: number; dy: number; dusk: number; blur: number }
const pose = (): Pose => ({ look: new THREE.Vector3(), eye: new THREE.Vector3(), dx: 0, dy: 0, dusk: 0, blur: 0 });

/** Where the camera must stand so that `shot` fills the part of the screen the page has left free. */
function stand(to: Pose, shot: Shot, free: Free, fov: number, size: { width: number; height: number }, t: number, px: number, py: number) {
  const s = SHOTS[shot];
  const phone = size.width < 900;
  const panel = Math.min(560, size.width * 0.44);
  const room = free === "above" ? { x: 0, y: 0, w: size.width, h: Math.max(180, size.height * 0.36) }
    : phone
    ? free === "top" || free === "left" || free === "middle" ? { x: 0, y: 56, w: size.width, h: size.height * 0.42 - 56 } : { x: 0, y: 40, w: size.width, h: size.height * 0.58 }
    : free === "middle" ? { x: size.width * 0.24, y: 64, w: size.width * 0.52, h: size.height * 0.46 }
    : free === "left" || free === "top" ? { x: 0, y: 60, w: size.width - panel, h: size.height - 90 }
    : free === "right" ? { x: size.width * 0.32, y: 40, w: size.width * 0.68, h: size.height - 80 }
    : { x: 0, y: 40, w: size.width, h: size.height - 80 };
  const slope = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const reach = Math.max(s.h / ((slope * room.h) / size.height), s.w / ((slope * room.w) / size.height));
  to.look.set(...s.look);
  to.eye.set(...s.from);
  to.eye.x += Math.sin(t * 0.13) * 0.035 + px * 0.05;
  to.eye.y += Math.sin(t * 0.1) * 0.012 + Math.max(-0.02, -py * 0.022);
  to.eye.normalize().multiplyScalar(reach).add(to.look);
  to.eye.y = Math.max(0.5, to.eye.y);
  to.dx = size.width / 2 - (room.x + room.w / 2);
  to.dy = size.height / 2 - (room.y + room.h / 2);
  to.dusk = s.dusk;
  to.blur = s.blur;
}

const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);

function Rig({ shot, free }: { shot: Shot; free: Free }) {
  const now = useRef<Pose | null>(null);
  const a = useRef(pose());
  const b = useRef(pose());
  const pointer = useThree((s) => s.pointer);
  useFrame(({ clock, camera, size }, raw) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const t = clock.elapsedTime;
    const to = a.current;
    const path = walk.path;
    if (path) {
      // On the first page the reader's own scrolling walks the camera down the lane.
      const at = Math.min(path.length - 1, Math.max(0, walk.at));
      const i = Math.floor(at);
      const k = ease(at - i);
      stand(to, path[i].shot, path[i].free, camera.fov, size, t, pointer.x, pointer.y);
      if (k > 0.0001 && path[i + 1]) {
        const next = b.current;
        stand(next, path[i + 1].shot, path[i + 1].free, camera.fov, size, t, pointer.x, pointer.y);
        to.look.lerp(next.look, k);
        to.eye.lerp(next.eye, k);
        to.dx += (next.dx - to.dx) * k;
        to.dy += (next.dy - to.dy) * k;
        to.dusk += (next.dusk - to.dusk) * k;
        to.blur += (next.blur - to.blur) * k;
      }
      to.eye.lerp(to.look, (walk.drift - 0.5) * 0.07);
    } else stand(to, shot, free, camera.fov, size, t, pointer.x, pointer.y);
    const at = (now.current ??= { ...pose(), look: to.look.clone(), eye: to.eye.clone(), dx: to.dx, dy: to.dy, dusk: to.dusk, blur: to.blur });
    const go = 1 - Math.exp(-Math.min(raw, 0.05) * (path ? 4.2 : 2.3));
    at.look.lerp(to.look, go);
    at.eye.lerp(to.eye, go);
    at.dx += (to.dx - at.dx) * go;
    at.dy += (to.dy - at.dy) * go;
    mood.dusk += (to.dusk - mood.dusk) * go * 0.7;
    mood.near += (to.blur - mood.near) * go;
    mood.focus = at.eye.distanceTo(at.look);
    camera.position.copy(at.eye);
    camera.lookAt(at.look);
    camera.setViewOffset(size.width, size.height, at.dx, at.dy, size.width, size.height);
  });
  return null;
}

const skyShader = {
  uniforms: { dusk: { value: 0 }, time: { value: 0 } },
  vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: `uniform float dusk, time; varying vec3 p;
    float r(vec2 q){ return fract(sin(dot(q, vec2(12.98, 78.23))) * 43758.5453); }
    float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); return mix(mix(r(i), r(i + vec2(1,0)), f.x), mix(r(i + vec2(0,1)), r(i + vec2(1,1)), f.x), f.y); }
    float cloud(vec2 q){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(q); q = q * 2.07 + 3.1; a *= .5; } return s; }
    void main(){
      vec3 d = normalize(p); float h = clamp(d.y, 0., 1.);
      float sun = pow(max(0., dot(d, normalize(vec3(-.65, .59, .47)))), 24.);
      float west = pow(max(0., dot(d, normalize(vec3(.86, .1, -.48)))), 4.);
      vec3 day = mix(vec3(.95, .85, .70), vec3(.27, .47, .70), pow(smoothstep(0., .62, h), .7)) + sun * vec3(1.6, 1.2, .7);
      float c = smoothstep(.46, .78, cloud(d.xz / (d.y + .22) * 1.5 + time * .004)) * smoothstep(.02, .22, h);
      day = mix(day, vec3(1.06, 1.01, .94), c * .7);
      vec3 night = mix(vec3(.62, .27, .19), vec3(.022, .035, .10), smoothstep(-.02, .40, h)) + west * vec3(.5, .17, .03);
      night = mix(night, vec3(.36, .17, .20), c * .34);
      if (h < .001) { day = vec3(.42, .37, .31); }
      gl_FragColor = vec4(mix(day * 1.12, night, dusk), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const FOG_DAY = new THREE.Color("#d9c7ab");
const FOG_NIGHT = new THREE.Color("#2e2030");
const SUN_DAY = new THREE.Color("#ffd49c");
const SUN_LOW = new THREE.Color("#ff8a4a");

/** What shiny things reflect: the sky alone, or the whole lane. */
function photograph(gl: THREE.WebGLRenderer, scene: THREE.Scene, skyOnly: boolean) {
  const hidden = skyOnly ? scene.children.filter((o) => o.visible && o.name !== "sky") : [];
  hidden.forEach((o) => { o.visible = false; });
  const maker = new THREE.PMREMGenerator(gl);
  const before = scene.environment;
  scene.environment = maker.fromScene(scene, 0, 0.1, 130, { position: new THREE.Vector3(0.4, 1.9, 5.2), size: 256 }).texture;
  before?.dispose();
  maker.dispose();
  hidden.forEach((o) => { o.visible = true; });
}

/**
 * Everything is made ready behind the shutter. With a sky to reflect from the start, each material is built once,
 * all of them side by side, and the first frame is drawn only when they are done. Must stay last in the scene.
 */
function Ready({ rich, onReady }: { rich: boolean; onReady: () => void }) {
  const get = useThree((s) => s.get);
  const first = useRef(rich);
  useEffect(() => {
    const { gl, scene, camera } = get();
    photograph(gl, scene, true);
    // The finishing passes want plain light values, the bare screen wants finished colours.
    const to = first.current ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;
    gl.setRenderTarget(to);
    const made = gl.compileAsync(scene, camera).catch(() => {});
    gl.setRenderTarget(null);
    let live = true;
    void Promise.race([made, new Promise((r) => setTimeout(r, 6000))]).then(() => { to?.dispose(); if (live) onReady(); });
    return () => { live = false; };
  }, [get, onReady]);
  return null;
}

/** A phone draws thirty times a second, which the eye accepts and the battery thanks. */
function Pace() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { const every = setInterval(() => invalidate(), 33); return () => clearInterval(every); }, [invalidate]);
  return null;
}

function Light({ phone }: { phone: boolean }) {
  const sun = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.HemisphereLight>(null);
  const tube = useRef<THREE.PointLight>(null);
  const sky = useRef<THREE.ShaderMaterial>(null);
  const frames = useRef(0);
  useFrame(({ scene, gl, clock }) => {
    const d = mood.dusk, t = clock.elapsedTime;
    if (sun.current) { sun.current.intensity = 5.2 * (1 - d) ** 1.5 + 0.1; sun.current.color.copy(SUN_DAY).lerp(SUN_LOW, Math.min(1, d * 1.6)); }
    if (fill.current) fill.current.intensity = 0.62 * (1 - d) + 0.24;
    // An old tube light hums: now and then it dips for a moment.
    const dip = Math.sin(t * 0.7) > 0.992 && Math.sin(t * 61) > 0 ? 0.72 : 1;
    if (tube.current) tube.current.intensity = (6.5 + d * 15) * dip;
    if (sky.current) { sky.current.uniforms.dusk.value = d; sky.current.uniforms.time.value = t; }
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, d);
    scene.environmentIntensity = (0.62 * (1 - d) + 0.12) * (phone ? 0.72 : 1);
    // On a phone the moving leaf shadows are redrawn a few times a second, not on every frame.
    if (phone) { gl.shadowMap.autoUpdate = false; if (frames.current % 4 === 0) gl.shadowMap.needsUpdate = true; }
    // Now the lane photographs itself, and that is what brass, glass and paint reflect. Phones keep the sky.
    if (++frames.current === 2 && !phone) photograph(gl, scene, false);
    if (frames.current === 3) setWorld({ ready: true });
  });
  const map = phone ? 1024 : 2048;
  return (
    <>
      <fog attach="fog" args={["#d9c7ab", 11, 74]} />
      <mesh name="sky" scale={90} frustumCulled={false}><sphereGeometry args={[1, 48, 28]} /><shaderMaterial ref={sky} args={[skyShader]} side={THREE.BackSide} depthWrite={false} fog={false} /></mesh>
      <hemisphereLight ref={fill} args={["#c3d8ea", "#a07c58", 1]} />
      <directionalLight ref={sun} position={[-9.4, 8.6, 6.8]} castShadow shadow-mapSize={[map, map]} shadow-radius={2.2} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={9} shadow-camera-bottom={-7} shadow-camera-near={1} shadow-camera-far={34} shadow-bias={-0.0004} shadow-normalBias={0.022} />
      <pointLight ref={tube} position={[0, 2.72, -1.2]} color="#fff1d2" distance={9} decay={1.6} />
    </>
  );
}

/** Dust in the sunlight. */
function Dust() {
  const points = useRef<THREE.Points>(null);
  const { shape, dot } = useMemo(() => {
    const rand = dice(88);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 140 }, () => [-4 + rand() * 9, 0.3 + rand() * 3.6, 0.4 + rand() * 4.4]).flat(), 3));
    const dot = decal(32, 32, (g) => { const f = g.createRadialGradient(16, 16, 0, 16, 16, 16); f.addColorStop(0, "rgba(255,240,210,1)"); f.addColorStop(1, "rgba(255,240,210,0)"); g.fillStyle = f; g.fillRect(0, 0, 32, 32); });
    return { shape, dot };
  }, []);
  useFrame(({ clock }) => {
    const p = points.current;
    if (!p) return;
    const t = clock.elapsedTime;
    p.position.set(Math.sin(t * 0.11) * 0.3, Math.sin(t * 0.17) * 0.12, Math.cos(t * 0.09) * 0.2);
    p.rotation.y = Math.sin(t * 0.05) * 0.03;
    (p.material as THREE.PointsMaterial).opacity = 0.42 * (1 - mood.dusk);
  });
  return <points ref={points} geometry={shape}><pointsMaterial map={dot} size={0.02} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}

const PILE: [number, number, number, number, number, number][] = [[0, 2.32, 0.39, 1.2, 0.42, 0.3], [1, 2.9, 0.39, 1.14, 0.42, -0.1], [2, 2.6, 0.79, 1.16, 0.38, 0.12]];

export default function Lane() {
  const { shot, free, on } = useWorldState();
  const font = useMemo(() => getComputedStyle(document.documentElement).getPropertyValue("--font-sign").trim() || "sans-serif", []);
  const phone = useMemo(() => innerWidth < 900 || matchMedia("(pointer: coarse)").matches, []);
  const [slow, setSlow] = useState(0);
  const onSlow = useCallback(() => setSlow((n) => Math.min(2, n + 1)), []);
  const [made, setMade] = useState(false);
  const onReady = useCallback(() => setMade(true), []);
  return (
    <Canvas shadows="percentage" dpr={phone ? [1, 1.4] : slow === 2 ? 0.75 : slow ? 1 : [1, 1.6]} frameloop={!on || !made ? "never" : phone ? "demand" : "always"} camera={{ fov: 30, near: 0.1, far: 220, position: [-6, 2.2, 9] }} gl={{ antialias: phone, powerPreference: "high-performance", toneMappingExposure: 0.98 }} eventSource={document.documentElement} eventPrefix="client" style={{ pointerEvents: "none" }} onCreated={(s) => { if (process.env.NODE_ENV !== "production") Object.assign(window, { lane: s }); }}>
      <Light phone={phone} />
      <Street font={font} />
      <Shop font={font} />
      <Tempo />
      <Cartons at={PILE} />
      {!phone && <Dust />}
      <Rig shot={shot} free={free} />
      {!phone && <Finish onSlow={onSlow} />}
      {phone && on && made && <Pace />}
      <Ready rich={!phone} onReady={onReady} />
    </Canvas>
  );
}

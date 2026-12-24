"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mood } from "./stuff";

/**
 * The last step before the screen, much like developing a photograph: soft shade where surfaces meet, a glow
 * round lamps, a blurred background in close-ups, then film-like tones. Written here for this lane, in four
 * small passes. Weak machines skip it, and a machine that turns out slow drops the costly parts by itself.
 */
const corner = "varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const DEPTH = `uniform sampler2D depth; uniform vec2 plane; uniform vec2 lens;
  float far(vec2 p){ float z = texture2D(depth, p).r * 2. - 1.; return 2. * plane.x * plane.y / (plane.y + plane.x - z * (plane.y - plane.x)); }
  vec3 spot(vec2 p, float d){ return vec3((p * 2. - 1.) * lens * d, -d); }
  float grainy(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

const SHADE = `varying vec2 at; uniform vec2 size; ${DEPTH}
  void main(){
    float d = far(at);
    if (d > 45.) { gl_FragColor = vec4(1., d / 90., 0., 1.); return; }
    vec2 px = 1. / size; vec3 p = spot(at, d);
    float dl = far(at - vec2(px.x, 0.)), dr = far(at + vec2(px.x, 0.)), db = far(at - vec2(0., px.y)), dt = far(at + vec2(0., px.y));
    vec3 x = abs(dl - d) < abs(dr - d) ? p - spot(at - vec2(px.x, 0.), dl) : spot(at + vec2(px.x, 0.), dr) - p;
    vec3 y = abs(db - d) < abs(dt - d) ? p - spot(at - vec2(0., px.y), db) : spot(at + vec2(0., px.y), dt) - p;
    vec3 n = normalize(cross(x, y));
    float turn = grainy(gl_FragCoord.xy) * 6.2832, dark = 0.;
    float reach = clamp(d * .055, .07, .5);
    for (int i = 0; i < 14; i++) {
      float k = (float(i) + .5) / 14., a = turn + float(i) * 2.39996;
      vec2 q = at + vec2(cos(a), sin(a)) * sqrt(k) * reach / (d * lens) * .5;
      float e = far(q); vec3 v = spot(q, e) - p; float len = dot(v, v);
      dark += max(0., dot(v, n) - .012 * d * .2) / (len + .0025) * smoothstep(reach * reach * 2.2, 0., len);
    }
    gl_FragColor = vec4(clamp(1. - dark * reach * .24, 0., 1.), d / 90., 0., 1.);
  }`;
const SMOOTH = `varying vec2 at; uniform sampler2D from; uniform vec2 step;
  void main(){ vec2 c = texture2D(from, at).rg; float sum = c.r * .2, w = .2;
    for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 s = texture2D(from, at + step * float(i)).rg; float k = exp(-float(i * i) * .09) * .2 * max(0., 1. - abs(s.g - c.g) * 90. / (.03 * c.g * 90. + .02)); sum += s.r * k; w += k; }
    gl_FragColor = vec4(sum / w, c.g, 0., 1.); }`;
const GLOW = `varying vec2 at; uniform sampler2D from; uniform vec2 step; uniform float cut;
  void main(){ vec3 c = vec3(0.); float w = 0.;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); vec3 s = min(texture2D(from, at + vec2(x, y) * step).rgb, vec3(24.)); float b = max(s.r, max(s.g, s.b)); if (cut > 0.) s *= max(0., b - cut) / max(b, .001); c += s * k; w += k; }
    gl_FragColor = vec4(c / w, 1.); }`;
const LENS = `varying vec2 at; uniform sampler2D from; uniform vec2 size; uniform float focus; uniform float soft; ${DEPTH}
  float out_(float d){ return clamp(abs(d - focus) / max(d, .4) * 1.9 - .16 - (1. - soft) * .5, 0., 1.) * soft; }
  void main(){
    float d = far(at), c = out_(d); vec3 sum = texture2D(from, at).rgb; float w = 1.; float turn = grainy(gl_FragCoord.xy) * 6.2832;
    for (int i = 1; i < 30; i++) { float k = sqrt(float(i) / 30.), a = turn + float(i) * 2.39996; vec2 q = at + vec2(cos(a), sin(a)) * k * vec2(size.y / size.x, 1.) * .021;
      float e = far(q), m = out_(e); float near = e > d + .05 ? min(m, c) : m; float use = smoothstep(k - .28, k + .06, near); vec3 s = min(texture2D(from, q).rgb, vec3(9.)); sum += s * use; w += use; }
    gl_FragColor = vec4(sum / w, c); }`;
const PRINT = `varying vec2 at; uniform sampler2D from, shade, glow, glow2, lensed; uniform vec2 size; uniform float useShade, useGlow, useLens, dusk, time;
  #include <tonemapping_pars_fragment>
  float grainy(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  void main(){
    vec4 back = texture2D(from, at); vec3 c = back.rgb;
    if (useLens > 0.) { vec4 l = texture2D(lensed, at); c = mix(c, l.rgb, smoothstep(.06, .4, l.a)); }
    if (useShade > 0.) { float a = texture2D(shade, at).r; float bright = dot(c, vec3(.3, .6, .1)); c *= mix(vec3(1.), mix(vec3(a * .92 + .02, a * .95 + .03, a) , vec3(1.), smoothstep(.7, 2.4, bright) * .6), useShade); }
    if (useGlow > 0.) c += (texture2D(glow, at).rgb * .5 + texture2D(glow2, at).rgb * .9) * useGlow * mix(.11, .3, dusk);
    c = ACESFilmicToneMapping(c);
    // Warm in the lights, slightly cool in the shade, and a touch darker at the edges.
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, 1.08); c *= mix(vec3(.965, .99, 1.045), vec3(1.025, 1.004, .965), smoothstep(.04, .62, l));
    vec2 v = at - .5; c *= 1. - dot(v, v) * .34;
    gl_FragColor = vec4(max(c, 0.), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + floor(time * 24.) * 7.31, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
  }`;

const target = (w: number, h: number, extra: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w)), Math.max(2, Math.floor(h)), { type: THREE.HalfFloatType, depthBuffer: false, ...extra });
const pass = (fragmentShader: string, names: string[]) => new THREE.ShaderMaterial({ vertexShader: corner, fragmentShader, uniforms: Object.fromEntries(names.map((n) => [n, { value: null as unknown }])), depthTest: false, depthWrite: false, toneMapped: false });
const LENSES = ["depth", "plane", "lens"];

function studio() {
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const shade = pass(SHADE, ["size", ...LENSES]), smooth = pass(SMOOTH, ["from", "step"]), glow = pass(GLOW, ["from", "step", "cut"]), lens = pass(LENS, ["from", "size", "focus", "soft", ...LENSES]);
  const print = pass(PRINT, ["from", "shade", "glow", "glow2", "lensed", "size", "useShade", "useGlow", "useLens", "dusk", "time", "toneMappingExposure"]);
  let full: THREE.WebGLRenderTarget | null = null;
  let parts: Record<"a" | "b" | "g1" | "g2" | "g3" | "g4" | "l", THREE.WebGLRenderTarget> | null = null;
  const drop = () => { full?.depthTexture?.dispose(); full?.dispose(); if (parts) Object.values(parts).forEach((t) => t.dispose()); full = null; parts = null; };
  const size = (w: number, h: number) => {
    if (full && full.width === Math.floor(w) && full.height === Math.floor(h)) return;
    drop();
    full = target(w, h, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(Math.floor(w), Math.floor(h), THREE.UnsignedIntType) });
    const at = (k: number, extra?: THREE.RenderTargetOptions) => target(w / k, h / k, extra);
    parts = { a: at(2), b: at(2), g1: at(4), g2: at(8), g3: at(16), g4: at(16), l: at(2) };
  };
  const run = (gl: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, values: Record<string, unknown>) => {
    for (const k in values) m.uniforms[k].value = values[k];
    quad.material = m;
    gl.setRenderTarget(to);
    gl.render(quad, camera);
  };
  return {
    render(gl: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera, level: number, time: number) {
      const w = gl.domElement.width, h = gl.domElement.height;
      size(w, h);
      if (!full || !parts) return;
      gl.setRenderTarget(full);
      gl.render(scene, view);
      const auto = gl.shadowMap.autoUpdate;
      gl.shadowMap.autoUpdate = false;
      const up = Math.tan(THREE.MathUtils.degToRad(view.fov / 2));
      const eye = { depth: full.depthTexture, plane: new THREE.Vector2(view.near, view.far), lens: new THREE.Vector2(up * (w / h), up) };
      const half = new THREE.Vector2(parts.a.width, parts.a.height), whole = new THREE.Vector2(w, h);
      if (level > 1) {
        run(gl, shade, parts.a, { size: half, ...eye });
        run(gl, smooth, parts.b, { from: parts.a.texture, step: new THREE.Vector2(1 / half.x, 0) });
        run(gl, smooth, parts.a, { from: parts.b.texture, step: new THREE.Vector2(0, 1 / half.y) });
      }
      if (level > 0) {
        const chain = [parts.g1, parts.g2, parts.g3, parts.g4];
        chain.forEach((t, i) => { const from = i ? chain[i - 1] : full!; run(gl, glow, t, { from: from.texture, step: new THREE.Vector2(1 / from.width, 1 / from.height), cut: i ? 0 : 1.15 }); });
      }
      const soft = level > 1 ? mood.near : 0;
      if (soft > 0.03) run(gl, lens, parts.l, { from: full.texture, size: half, focus: mood.focus, soft, ...eye });
      run(gl, print, null, { from: full.texture, shade: parts.a.texture, glow: parts.g2.texture, glow2: parts.g4.texture, lensed: parts.l.texture, size: whole, useShade: level > 1 ? 1 : 0, useGlow: level > 0 ? 1 : 0, useLens: soft > 0.03 ? 1 : 0, dusk: mood.dusk, time, toneMappingExposure: gl.toneMappingExposure });
      gl.shadowMap.autoUpdate = auto;
    },
    drop() { drop(); quad.geometry.dispose(); for (const m of [shade, smooth, glow, lens, print]) m.dispose(); },
  };
}

/** Three steps of quality. It starts at the top and comes down only if frames are slow. */
export default function Finish({ onSlow }: { onSlow: () => void }) {
  const room = useMemo(() => studio(), []);
  const level = useRef(2);
  const pace = useRef({ frames: 0, spent: 0, waited: 0 });
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => { invalidate(); return () => room.drop(); }, [room, invalidate]);
  useFrame(({ gl, scene, camera, clock }, delta) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    room.render(gl, scene, camera, level.current, clock.elapsedTime);
    const p = pace.current;
    // The first two seconds are spent loading, and a hidden tab reports huge gaps.
    if ((p.waited += Math.min(delta, 0.1)) < 2 || delta > 0.25) return;
    p.frames++;
    p.spent += delta;
    if (p.frames < 60) return;
    // Some browsers hold every page to 30 frames a second to save the battery. That is not a slow machine.
    if (p.spent / p.frames > 0.039) { if (level.current > 0) level.current--; else onSlow(); }
    p.frames = p.spent = 0;
  }, 1);
  return null;
}

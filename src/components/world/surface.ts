import * as THREE from "three";

/**
 * Every surface in the lane is painted here in code, three times over: its colour, how high each point stands,
 * and how dull or shiny it is. The heights become real bumps that catch the light. No photos, no downloads.
 */
export type Pen = CanvasRenderingContext2D;
export type Rand = () => number;
export interface Surface { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture }
interface Options { seed?: number; bumps?: number; tile?: [number, number]; size?: number }

/** Phones paint at half the size, which is a quarter of the work and memory. */
const small = () => typeof innerWidth === "number" && innerWidth < 900;

export function dice(seed: number): Rand {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

function pen(w: number, h: number, q: number, fill: string): Pen {
  const c = document.createElement("canvas");
  c.width = Math.round(w * q);
  c.height = Math.round(h * q);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.scale(q, q);
  g.fillStyle = fill;
  g.fillRect(0, 0, w, h);
  return g;
}

function texture(canvas: HTMLCanvasElement, colour: boolean, tile?: [number, number]) {
  const t = new THREE.CanvasTexture(canvas);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (tile) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...tile); }
  return t;
}

/** Turns painted heights into the direction each point faces. */
function facing(heights: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const { width: w, height: h } = heights;
  const from = heights.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const to = g.createImageData(w, h);
  const out = to.data;
  const k = strength / 255;
  for (let y = 0; y < h; y++) {
    const up = ((y + h - 1) % h) * w, down = ((y + 1) % h) * w, row = y * w;
    for (let x = 0; x < w; x++) {
      const nx = (from[(row + ((x + w - 1) % w)) * 4] - from[(row + ((x + 1) % w)) * 4]) * k;
      const ny = (from[(down + x) * 4] - from[(up + x) * 4]) * k;
      const n = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (row + x) * 4;
      out[i] = nx * n + 127.5;
      out[i + 1] = ny * n + 127.5;
      out[i + 2] = n + 127.5;
      out[i + 3] = 255;
    }
  }
  g.putImageData(to, 0, 0);
  return c;
}

/** `draw` gets three pens: colour, height (grey is level, white stands out) and dullness (black is a mirror). */
export function surface(w: number, h: number, draw: (g: Pen, up: Pen, dull: Pen, rand: Rand) => void, { seed = 1, bumps = 3, tile, size = 1 }: Options = {}): Surface {
  const q = (small() ? 0.5 : 1) * size;
  const g = pen(w, h, q, "#888");
  const up = pen(w, h, q, "#808080");
  const dull = pen(w, h, q, "#d0d0d0");
  draw(g, up, dull, dice(seed));
  return { map: texture(g.canvas, true, tile), normalMap: texture(facing(up.canvas, bumps), false, tile), roughnessMap: texture(dull.canvas, false, tile) };
}

/** Colour only, for signs, labels and paper. */
export function picture(w: number, h: number, draw: (g: Pen, rand: Rand) => void, seed = 1): Surface {
  const g = pen(w, h, 1, "#fff");
  draw(g, dice(seed));
  return { map: texture(g.canvas, true) };
}

/** A see-through patch laid over another surface: rain streaks, dirt, soft shadows. */
export function decal(w: number, h: number, draw: (g: Pen, rand: Rand) => void, seed = 1): THREE.Texture {
  const g = pen(w, h, 1, "#fff");
  g.clearRect(0, 0, w, h);
  draw(g, dice(seed));
  return texture(g.canvas, true);
}

/** Bumps only, to lay over many different colours. */
export function relief(w: number, h: number, draw: (up: Pen, rand: Rand) => void, { seed = 1, bumps = 3, tile }: Options = {}): THREE.Texture {
  const up = pen(w, h, small() ? 0.5 : 1, "#808080");
  draw(up, dice(seed));
  return texture(facing(up.canvas, bumps), false, tile);
}

export function forget(s: Surface) { s.map.dispose(); s.normalMap?.dispose(); s.roughnessMap?.dispose(); }

/* Brushes used by many surfaces */

/** Soft blotches of dirt and old lime wash. */
export function grime(g: Pen, rand: Rand, w: number, h: number, n: number, dark = 0.05, far = 90) {
  for (let i = 0; i < n; i++) {
    const x = rand() * w, y = rand() * h, r = 10 + rand() * far;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(${rand() > 0.6 ? "255,250,235" : "40,32,26"},${dark * (0.4 + rand())})`);
    f.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
/** Fine grain: thousands of light and dark specks. */
export function specks(g: Pen, rand: Rand, w: number, h: number, n: number, light: string, dark: string, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() > 0.5 ? light : dark;
    const s = 0.6 + rand() * size;
    g.fillRect(rand() * w, rand() * h, s, s);
  }
}
/** A thin wandering line on every pen given, for cracks. */
export function crack(pens: [Pen, string, number][], rand: Rand, w: number, h: number, steps = 12, stride = 60) {
  let x = rand() * w, y = rand() * h;
  const path: [number, number][] = [[x, y]];
  let turn = rand() * Math.PI * 2;
  for (let k = 0; k < steps; k++) { turn += (rand() - 0.5) * 1.3; path.push([(x += Math.cos(turn) * stride * rand()), (y += Math.sin(turn) * stride * rand())]); }
  for (const [g, colour, width] of pens) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    path.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.stroke();
  }
}
/** An uneven round patch, as a path ready to fill or clip. */
export function blob(g: Pen, rand: Rand, x: number, y: number, r: number, squash = 1) {
  const n = 14;
  const at = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const d = r * (0.62 + rand() * 0.6); return [x + Math.cos(a) * d, y + Math.sin(a) * d * squash] as const; });
  g.beginPath();
  at.forEach((p, i) => { const q = at[(i + 1) % n]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (!i) g.moveTo((at[n - 1][0] + p[0]) / 2, (at[n - 1][1] + p[1]) / 2); g.quadraticCurveTo(p[0], p[1], mx, my); });
  g.closePath();
}

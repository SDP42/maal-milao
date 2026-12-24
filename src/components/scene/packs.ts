import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Shape = "pouch" | "box" | "bottle";
export interface Stack { id: string; label: string; color: string; counted: number; billed: number; shape?: Shape }

export const PACK = { w: 0.17, h: 0.2, d: 0.085 };
const COLS = 5;
const ROWS = 4;
/** Above this, the scene shows a capped pile and the label keeps the true number. */
export const MAX_DRAWN = 60;

/** Where pack number `index` of group `group` sits on a tray. */
export function slot(index: number, group: number, groups: number): THREE.Vector3 {
  const col = index % COLS;
  const row = Math.floor(index / COLS) % ROWS;
  const layer = Math.floor(index / (COLS * ROWS));
  const width = COLS * (PACK.w + 0.012) + 0.1;
  return new THREE.Vector3(
    (group - (groups - 1) / 2) * width + (col - (COLS - 1) / 2) * (PACK.w + 0.012),
    PACK.h / 2 + layer * (PACK.h + 0.004),
    (row - (ROWS - 1) / 2) * (PACK.d + 0.07),
  );
}

/** A filled pouch: fat in the middle, pressed flat along the crimped top and bottom. */
function pouch(w: number, h: number, d: number, fine: boolean): THREE.BufferGeometry {
  const cols = fine ? 10 : 6, rows = fine ? 14 : 8;
  const at: number[] = [], uv: number[] = [], index: number[] = [];
  for (const side of [1, -1]) {
    const start = at.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows, a = u * 2 - 1, b = v * 2 - 1;
      const sunk = b + 0.14 * (1 - b * b); // what is inside settles towards the bottom
      const end = Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(sunk) / 0.88), 3.4));
      const belly = Math.pow(end, 0.55);
      const across = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(a), 2.6)), 0.5);
      at.push((a * w * (1 - 0.08 * belly)) / 2, (b * h) / 2, side * ((d / 2) * belly * across + 0.0015));
      uv.push(side > 0 ? u : 1 - u, v);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = start + j * (cols + 1) + i, q = p + cols + 1;
      if (side > 0) index.push(p, p + 1, q + 1, p, q + 1, q); else index.push(p, q + 1, p + 1, p, q, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const BOTTLE = [[0, 0], [0.38, 0], [0.45, 0.025], [0.46, 0.09], [0.43, 0.13], [0.46, 0.17], [0.46, 0.6], [0.44, 0.67], [0.33, 0.77], [0.17, 0.85], [0.155, 0.885], [0.2, 0.89], [0.2, 0.985], [0.17, 1], [0, 1]];
function bottle(w: number, h: number, d: number, fine: boolean): THREE.BufferGeometry {
  const r = Math.min(w, d * 1.35);
  const g = new THREE.LatheGeometry(BOTTLE.map(([x, y]) => new THREE.Vector2(x * r, y * h)), fine ? 22 : 12);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / h);
  return g.rotateY(Math.PI).translate(0, -h / 2, 0);
}

export function packShape(shape: Shape = "box", w = PACK.w, h = PACK.h, d = PACK.d, fine = true): THREE.BufferGeometry {
  if (shape === "pouch") return pouch(w, h, d * 1.12, fine);
  if (shape === "bottle") return bottle(w, h, d, fine);
  return new RoundedBoxGeometry(w, h, d, fine ? 2 : 1, Math.min(w, h, d) * 0.06);
}

function shade(hex: string, by: number) {
  return `#${new THREE.Color(hex).offsetHSL(0, 0, by).getHexString()}`;
}
const number = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);

function fit(g: CanvasRenderingContext2D, words: string, room: number, size: number) {
  do { g.font = `800 ${size}px "Baloo 2", "Arial Black", "Noto Sans Devanagari", sans-serif`; size -= 4; } while (g.measureText(words).width > room && size > 18);
}

/** Paints a pack label. These are our own plain designs, not brand artwork. */
export function packTexture(label: string, color: string, paper: boolean, shape: Shape = "box"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  const wide = shape === "bottle" && !paper;
  c.width = wide ? 512 : 256;
  c.height = 300;
  const W = c.width;
  const g = c.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (paper) {
    g.fillStyle = "#fbf4e2"; g.fillRect(0, 0, 256, 300);
    g.strokeStyle = "#c9b98f";
    for (let y = 40; y < 300; y += 26) { g.beginPath(); g.moveTo(16, y); g.lineTo(240, y); g.stroke(); }
    g.fillStyle = color; g.fillRect(0, 0, 256, 20);
    g.fillStyle = "#2b2140"; fit(g, label, 206, 78); g.fillText(label, 128, 162);
  } else if (wide) {
    // Oil: a clear golden body, a paper label round the middle and a coloured cap.
    const f = g.createLinearGradient(0, 0, 0, 300);
    f.addColorStop(0, shade(color, 0.12)); f.addColorStop(1, shade(color, -0.1)); g.fillStyle = f; g.fillRect(0, 0, W, 300);
    g.fillStyle = "rgba(255,250,210,.4)"; for (const x of [60, 200, 330, 460]) g.fillRect(x, 0, 16, 300);
    g.fillStyle = "#1c7a46"; g.fillRect(0, 0, W, 36); g.fillStyle = "rgba(0,0,0,.22)"; for (let x = 0; x < W; x += 10) g.fillRect(x, 4, 4, 26);
    g.fillStyle = "#fffaf0"; g.fillRect(0, 122, W, 124); g.fillStyle = "#1c7a46"; g.fillRect(0, 122, W, 14); g.fillRect(0, 232, W, 14);
    g.fillStyle = shade(color, -0.24); fit(g, label, 168, 58);
    for (const x of [0, 256, 512]) g.fillText(label, x, 186);
  } else {
    const kind = number(label) % 3;
    const f = g.createLinearGradient(0, 0, 256, 300);
    f.addColorStop(0, shade(color, 0.08)); f.addColorStop(0.5, color); f.addColorStop(1, shade(color, -0.12)); g.fillStyle = f; g.fillRect(0, 0, 256, 300);
    if (kind === 0) {
      g.fillStyle = "rgba(255,255,255,.24)"; g.beginPath(); g.arc(214, 66, 112, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.arc(30, 280, 90, 0, 7); g.fill();
    } else if (kind === 1) {
      g.fillStyle = shade(color, 0.2); g.beginPath(); g.moveTo(0, 214); g.bezierCurveTo(90, 176, 160, 270, 256, 206); g.lineTo(256, 300); g.lineTo(0, 300); g.fill();
      g.fillStyle = "#fff5da"; for (const [x, y, r] of [[58, 254, 24], [106, 262, 20], [200, 252, 26]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      g.fillStyle = shade(color, -0.1); for (const [x, y] of [[52, 250], [64, 260], [102, 258], [112, 266], [194, 246], [206, 258]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    } else {
      g.fillStyle = "rgba(255,255,255,.88)"; g.fillRect(0, 214, 256, 48); g.fillStyle = shade(color, -0.14); g.fillRect(0, 222, 256, 6); g.fillRect(0, 248, 256, 6);
    }
    g.save(); g.translate(128, 138); g.rotate(-0.11);
    g.fillStyle = "rgba(0,0,0,.24)"; g.beginPath(); g.ellipse(4, 8, 114, 56, 0, 0, 7); g.fill();
    g.fillStyle = "#fff8e7"; g.beginPath(); g.ellipse(0, 0, 114, 56, 0, 0, 7); g.fill();
    g.strokeStyle = shade(color, -0.16); g.lineWidth = 5; g.beginPath(); g.ellipse(0, 0, 105, 48, 0, 0, 7); g.stroke();
    g.fillStyle = shade(color, -0.2); fit(g, label, 186, 74); g.fillText(label, 0, 3); g.restore();
    g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(24, 38, 62, 7); g.fillRect(24, 51, 40, 6);
    if (shape === "pouch") { g.fillStyle = "rgba(255,255,255,.3)"; g.fillRect(0, 0, 256, 17); g.fillRect(0, 283, 256, 17); g.fillStyle = "rgba(0,0,0,.2)"; for (let x = 0; x < 256; x += 6) { g.fillRect(x, 0, 3, 17); g.fillRect(x, 283, 3, 17); } }
    else { g.fillStyle = "rgba(0,0,0,.13)"; g.fillRect(0, 0, 256, 5); g.fillRect(0, 295, 256, 5); g.fillRect(0, 0, 4, 300); g.fillRect(252, 0, 4, 300); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Positive tilt lowers the counted side. */
export function targetTilt(stacks: Stack[], hasBill: boolean): number {
  const counted = stacks.reduce((n, s) => n + s.counted, 0);
  if (!hasBill) return counted ? Math.min(0.2, 0.06 + counted * 0.0018) : 0;
  const difference = counted - stacks.reduce((n, s) => n + s.billed, 0);
  return difference ? Math.sign(difference) * Math.min(0.24, 0.1 + Math.abs(difference) * 0.012) : 0;
}

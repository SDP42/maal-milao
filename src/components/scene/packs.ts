import * as THREE from "three";

export interface Stack { id: string; label: string; color: string; counted: number; billed: number }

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

function shade(hex: string, by: number) {
  return `#${new THREE.Color(hex).offsetHSL(0, 0, by).getHexString()}`;
}

/** Paints a pack label. These are our own plain designs, not brand artwork. */
export function packTexture(label: string, color: string, paper: boolean): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 300;
  const g = c.getContext("2d")!;
  if (paper) {
    g.fillStyle = "#fbf4e2";
    g.fillRect(0, 0, 256, 300);
    g.strokeStyle = "#c9b98f";
    for (let y = 40; y < 300; y += 26) { g.beginPath(); g.moveTo(16, y); g.lineTo(240, y); g.stroke(); }
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 20);
    g.fillStyle = "#2b2140";
  } else {
    const fill = g.createLinearGradient(0, 0, 256, 300);
    fill.addColorStop(0, shade(color, 0.09));
    fill.addColorStop(0.5, color);
    fill.addColorStop(1, shade(color, -0.12));
    g.fillStyle = fill;
    g.fillRect(0, 0, 256, 300);
    g.fillStyle = "rgba(255,255,255,.2)";
    g.beginPath(); g.arc(210, 70, 120, 0, 7); g.fill();
    g.fillStyle = "rgba(0,0,0,.16)";
    for (let x = 0; x < 256; x += 8) { g.fillRect(x, 0, 4, 12); g.fillRect(x, 288, 4, 12); }
    g.fillStyle = "#fff8e7";
    g.beginPath(); g.ellipse(128, 160, 116, 58, -0.12, 0, 7); g.fill();
    g.fillStyle = shade(color, -0.2);
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 78;
  do { g.font = `800 ${size}px "Baloo 2", "Arial Black", sans-serif`; size -= 4; } while (g.measureText(label).width > 206 && size > 20);
  g.save(); g.translate(128, 162); g.rotate(paper ? 0 : -0.12); g.fillText(label, 0, 0); g.restore();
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

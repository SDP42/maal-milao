import * as THREE from "three";
import { blob, crack, decal, grime, picture, relief, specks, surface, type Pen, type Rand, type Surface } from "./surface";

/** Every surface is painted here in code. No photos, models or brand artwork. */
const TAU = Math.PI * 2;
const round = (g: Pen, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

/** Old lime wash over plaster, left nearly white so each house can tint it. One picture serves the whole lane. */
export function plaster(): Surface {
  const s = surface(1024, 1024, (g, up, dull, rand) => {
    g.fillStyle = "#ece7dc";
    g.fillRect(0, 0, 1024, 1024);
    // The mason's trowel leaves long shallow marks.
    for (let i = 0; i < 420; i++) {
      up.save();
      up.translate(rand() * 1024, rand() * 1024);
      up.rotate((rand() - 0.5) * 1.4);
      up.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "0,0,0"},${0.03 + rand() * 0.06})`;
      up.beginPath();
      up.ellipse(0, 0, 30 + rand() * 120, 5 + rand() * 20, 0, 0, TAU);
      up.fill();
      up.restore();
    }
    specks(up, rand, 1024, 1024, 24000, "rgba(255,255,255,.2)", "rgba(0,0,0,.2)", 2.2);
    grime(g, rand, 1024, 1024, 110, 0.1, 190);
    specks(g, rand, 1024, 1024, 9000, "rgba(255,255,255,.1)", "rgba(70,55,40,.12)", 2);
    // Paint has come away here and there, down to cement and sometimes brick.
    for (let i = 0; i < 11; i++) {
      const x = rand() * 1024, y = rand() * 1024, r = 18 + rand() * 62, squash = 0.5 + rand() * 0.6;
      const brick = i % 3 === 0;
      const seed = [...Array(28)].map(() => rand());
      const again = () => { let k = 0; return () => seed[k++ % seed.length]; };
      g.save(); up.save(); dull.save();
      blob(g, again(), x, y, r, squash);
      g.fillStyle = "#c2b7a5"; g.fill(); g.strokeStyle = "rgba(255,252,240,.7)"; g.lineWidth = 2.5; g.stroke(); g.clip();
      blob(up, again(), x, y, r, squash);
      up.fillStyle = "#5e5e5e"; up.fill(); up.clip();
      blob(dull, again(), x, y, r, squash);
      dull.fillStyle = "#fafafa"; dull.fill(); dull.restore();
      if (brick) for (let row = -4; row < 5; row++) for (let c = -4; c < 5; c++) {
        const bx = x + c * 38 + (row % 2) * 19, by = y + row * 14;
        g.fillStyle = `rgb(${168 + rand() * 30},${98 + rand() * 24},${74 + rand() * 18})`;
        g.fillRect(bx, by, 35, 11);
        up.fillStyle = "#727272"; up.fillRect(bx, by, 35, 11);
      }
      grime(g, rand, 1024, 1024, 0);
      specks(up, rand, 1024, 1024, 0, "", "");
      g.restore(); up.restore();
    }
    for (let i = 0; i < 9; i++) crack([[g, "rgba(60,46,36,.5)", 1.1], [up, "rgba(0,0,0,.6)", 2]], rand, 1024, 1024, 14, 52);
  }, { seed: 11, bumps: 4.2 });
  for (const t of [s.map, s.normalMap!, s.roughnessMap!]) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return s;
}

/** The same picture at the size of one wall. Clones share one upload to the graphics chip. */
export function cut(s: Surface, across: number, up: number, shift = 0): Surface {
  const one = (t?: THREE.Texture) => { if (!t) return undefined; const c = t.clone(); c.repeat.set(across, up); c.offset.set(shift, shift * 0.37); c.needsUpdate = true; return c; };
  return { map: one(s.map)!, normalMap: one(s.normalMap), roughnessMap: one(s.roughnessMap) };
}

/** Rolling steel: ridges, dents, chipped paint. Also left pale, to be tinted. */
export function shutter(): Surface {
  return surface(512, 512, (g, up, dull, rand) => {
    g.fillStyle = "#e2e2de";
    g.fillRect(0, 0, 512, 512);
    dull.fillStyle = "#8c8c8c";
    dull.fillRect(0, 0, 512, 512);
    const pitch = 32;
    for (let y = 0; y < 512; y++) {
      const k = (y % pitch) / pitch;
      const high = Math.pow(Math.sin(Math.PI * k), 0.55);
      up.fillStyle = `rgb(${70 + high * 150},${70 + high * 150},${70 + high * 150})`;
      up.fillRect(0, y, 512, 1);
      if (high < 0.45) { g.fillStyle = `rgba(20,18,16,${(0.45 - high) * 1.1})`; g.fillRect(0, y, 512, 1); }
    }
    for (let i = 0; i < 26; i++) {
      const x = rand() * 512, y = rand() * 512, r = 14 + rand() * 46;
      const f = up.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, `rgba(0,0,0,${0.1 + rand() * 0.18})`);
      f.addColorStop(1, "rgba(0,0,0,0)");
      up.fillStyle = f;
      up.fillRect(x - r, y - r, r * 2, r * 2);
    }
    grime(g, rand, 512, 512, 40, 0.13, 100);
    for (let i = 0; i < 150; i++) {
      const x = rand() * 512, y = Math.floor(rand() * 16) * pitch + 12 + rand() * 8;
      g.fillStyle = rand() > 0.45 ? "rgba(122,84,60,.6)" : "rgba(255,255,255,.35)";
      g.fillRect(x, y, 1 + rand() * 7, 1 + rand() * 2.4);
      dull.fillStyle = "#e8e8e8";
      dull.fillRect(x, y, 2 + rand() * 7, 3);
    }
    for (let i = 0; i < 24; i++) {
      const x = rand() * 512;
      const f = g.createLinearGradient(0, 0, 0, 512);
      f.addColorStop(0, "rgba(60,40,28,0)"); f.addColorStop(rand(), `rgba(60,40,28,${0.06 + rand() * 0.12})`); f.addColorStop(1, "rgba(60,40,28,0)");
      g.fillStyle = f;
      g.fillRect(x, 0, 2 + rand() * 9, 512);
    }
  }, { seed: 3, bumps: 5.5, tile: [1, 2] });
}

/** Tar road, mended more than once. */
export function road(): Surface {
  return surface(1024, 1024, (g, up, dull, rand) => {
    g.fillStyle = "#6b6760";
    g.fillRect(0, 0, 1024, 1024);
    dull.fillStyle = "#e4e4e4";
    dull.fillRect(0, 0, 1024, 1024);
    grime(g, rand, 1024, 1024, 150, 0.15, 160);
    for (let i = 0; i < 7; i++) {
      const x = 90 + rand() * 840, y = 90 + rand() * 840, r = 40 + rand() * 90;
      const seed = [...Array(28)].map(() => rand());
      const again = () => { let k = 0; return () => seed[k++ % seed.length]; };
      blob(g, again(), x, y, r, 0.6); g.fillStyle = "rgba(48,46,45,.72)"; g.fill(); g.strokeStyle = "rgba(30,28,27,.6)"; g.lineWidth = 3; g.stroke();
      blob(up, again(), x, y, r, 0.6); up.fillStyle = "rgba(170,170,170,.75)"; up.fill();
      blob(dull, again(), x, y, r, 0.6); dull.fillStyle = "#a8a8a8"; dull.fill();
    }
    // Stones in the tar.
    for (let i = 0; i < 26000; i++) {
      const x = rand() * 1024, y = rand() * 1024, s = 0.8 + rand() * 2.6, v = rand();
      g.fillStyle = v > 0.55 ? `rgba(214,204,188,${0.1 + rand() * 0.22})` : `rgba(26,24,22,${0.12 + rand() * 0.24})`;
      g.fillRect(x, y, s, s);
      up.fillStyle = v > 0.4 ? "rgba(255,255,255,.4)" : "rgba(0,0,0,.36)";
      up.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 15; i++) crack([[g, "rgba(24,21,19,.62)", 1.6], [up, "rgba(0,0,0,.85)", 3]], rand, 1024, 1024, 18, 66);
    // Dust blown off the wheels.
    for (let i = 0; i < 26; i++) {
      const x = rand() * 1024, y = rand() * 1024, r = 60 + rand() * 150;
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, `rgba(196,170,130,${0.08 + rand() * 0.12})`); f.addColorStop(1, "rgba(196,170,130,0)");
      g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, { seed: 5, bumps: 3.4, tile: [9, 4] });
}

/** Kota stone slabs, worn smooth by feet. */
export function stone(): Surface {
  return surface(512, 512, (g, up, dull, rand) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 112 + rand() * 34, lift = 120 + rand() * 26;
      g.fillStyle = `rgb(${v},${v + 9},${v + 1})`; g.fillRect(x * 128, y * 128, 128, 128);
      up.fillStyle = `rgb(${lift},${lift},${lift})`; up.fillRect(x * 128, y * 128, 128, 128);
      const d = 120 + rand() * 60; dull.fillStyle = `rgb(${d},${d},${d})`; dull.fillRect(x * 128, y * 128, 128, 128);
      for (let k = 0; k < 7; k++) { g.strokeStyle = `rgba(${rand() > 0.5 ? "230,236,224" : "60,66,60"},.12)`; g.lineWidth = 1 + rand() * 5; g.beginPath(); g.moveTo(x * 128, y * 128 + rand() * 128); g.quadraticCurveTo(x * 128 + 64, y * 128 + rand() * 128, x * 128 + 128, y * 128 + rand() * 128); g.stroke(); }
    }
    for (let k = 0; k <= 4; k++) for (const [p, c, w] of [[g, "#4b4a43", 4], [up, "#2c2c2c", 5], [dull, "#fff", 5]] as const) { p.fillStyle = c; p.fillRect(k * 128 - w / 2, 0, w, 512); p.fillRect(0, k * 128 - w / 2, 512, w); }
    grime(g, rand, 512, 512, 60, 0.13, 100);
    specks(g, rand, 512, 512, 3600, "rgba(240,240,225,.12)", "rgba(35,38,34,.2)", 2);
    specks(up, rand, 512, 512, 4200, "rgba(255,255,255,.14)", "rgba(0,0,0,.2)", 2);
    for (let i = 0; i < 5; i++) crack([[g, "rgba(40,40,36,.55)", 1], [up, "rgba(0,0,0,.6)", 1.6]], rand, 512, 512, 7, 40);
  }, { seed: 8, bumps: 3.6 });
}

/** Rough cement for kerbs, sills and slabs. */
export function cement(): Surface {
  const s = surface(256, 256, (g, up, _, rand) => {
    g.fillStyle = "#cdc6b8"; g.fillRect(0, 0, 256, 256);
    grime(g, rand, 256, 256, 40, 0.18, 70);
    specks(g, rand, 256, 256, 3200, "rgba(255,255,250,.2)", "rgba(60,52,44,.26)", 2);
    specks(up, rand, 256, 256, 3600, "rgba(255,255,255,.3)", "rgba(0,0,0,.34)", 2.4);
    for (let i = 0; i < 4; i++) crack([[g, "rgba(50,42,36,.5)", 1], [up, "rgba(0,0,0,.7)", 1.6]], rand, 256, 256, 8, 26);
  }, { seed: 17, bumps: 3 });
  for (const t of [s.map, s.normalMap!, s.roughnessMap!]) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  return s;
}

export function wood(tone = "#7a4a2a", polish = 150): Surface {
  return surface(512, 256, (g, up, dull, rand) => {
    g.fillStyle = tone; g.fillRect(0, 0, 512, 256);
    dull.fillStyle = `rgb(${polish},${polish},${polish})`; dull.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 300; i++) {
      const light = rand() > 0.55, y = rand() * 256, w = 0.5 + rand() * 2.2, a = (rand() - 0.5) * 24, b = (rand() - 0.5) * 24, c = (rand() - 0.5) * 10;
      const path = (p: Pen) => { p.lineWidth = w; p.beginPath(); p.moveTo(-4, y); p.bezierCurveTo(170, y + a, 340, y + b, 516, y + c); p.stroke(); };
      g.strokeStyle = light ? "rgba(255,206,150,.13)" : "rgba(28,13,5,.22)"; path(g);
      up.strokeStyle = light ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.26)"; path(up);
      if (!light) { dull.strokeStyle = "rgba(255,255,255,.12)"; path(dull); }
    }
    for (let i = 0; i < 3; i++) {
      const x = 40 + rand() * 430, y = 30 + rand() * 190;
      for (let k = 6; k > 0; k--) { g.strokeStyle = `rgba(30,14,6,${0.12 + (6 - k) * 0.04})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, k * 5.5, k * 2.3, 0, 0, TAU); g.stroke(); }
    }
    grime(g, rand, 512, 256, 24, 0.12, 70);
    for (let i = 0; i < 22; i++) { const x = rand() * 512, y = rand() * 256; g.strokeStyle = "rgba(240,210,170,.16)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 90, y + (rand() - 0.5) * 30); g.stroke(); }
  }, { seed: 4, bumps: 2.2, tile: [1, 1] });
}

/** Striped canvas, bleached by the sun and dusty along the top. */
export function awning(): Surface {
  return surface(1024, 512, (g, up, dull, rand) => {
    dull.fillStyle = "#f4f4f4"; dull.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#eee6d4" : "#23705f"; g.fillRect(i * 64, 0, 64, 512); }
    for (let y = 0; y < 512; y += 4) for (let x = 0; x < 1024; x += 4) { up.fillStyle = (x + y) % 8 ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.16)"; up.fillRect(x, y, 4, 4); }
    for (let i = 1; i < 16; i++) { up.fillStyle = "rgba(0,0,0,.4)"; up.fillRect(i * 64 - 2, 0, 3, 512); g.fillStyle = "rgba(40,34,26,.22)"; g.fillRect(i * 64 - 1.5, 0, 3, 512); }
    const f = g.createLinearGradient(0, 0, 0, 512);
    f.addColorStop(0, "rgba(120,100,74,.42)"); f.addColorStop(0.35, "rgba(150,130,100,.12)"); f.addColorStop(1, "rgba(255,248,226,.16)");
    g.fillStyle = f; g.fillRect(0, 0, 1024, 512);
    grime(g, rand, 1024, 512, 70, 0.12, 120);
    for (let i = 0; i < 60; i++) { const x = rand() * 1024; const h = 120 + rand() * 380; const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, `rgba(70,54,36,${0.05 + rand() * 0.12})`); k.addColorStop(1, "rgba(70,54,36,0)"); g.fillStyle = k; g.fillRect(x, 0, 2 + rand() * 16, h); }
  }, { seed: 6, bumps: 1.5 });
}

/** Jute sacking: threads over and under. */
export function burlap(): Surface {
  return surface(256, 256, (g, up, dull, rand) => {
    dull.fillStyle = "#fff"; dull.fillRect(0, 0, 256, 256);
    g.fillStyle = "#7d6038"; g.fillRect(0, 0, 256, 256);
    up.fillStyle = "#3c3c3c"; up.fillRect(0, 0, 256, 256);
    const n = 32, s = 256 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const over = (x + y) % 2 === 0, v = rand() * 34;
      g.fillStyle = `rgb(${176 + v},${142 + v},${92 + v * 0.8})`;
      const [bx, by, bw, bh] = over ? [x * s - 1, y * s + 1.4, s + 2, s - 2.8] : [x * s + 1.4, y * s - 1, s - 2.8, s + 2];
      round(g, bx, by, bw, bh, 2); g.fill();
      up.fillStyle = over ? "#d8d8d8" : "#a8a8a8"; round(up, bx, by, bw, bh, 2); up.fill();
    }
    grime(g, rand, 256, 256, 20, 0.16, 60);
  }, { seed: 9, bumps: 4, tile: [7, 4] });
}

/** Grain, lentils or sugar seen from above. Pale, to be tinted. */
export function grain(): Surface {
  return surface(256, 256, (g, up, dull, rand) => {
    dull.fillStyle = "#c8c8c8"; dull.fillRect(0, 0, 256, 256);
    g.fillStyle = "#8a8276"; g.fillRect(0, 0, 256, 256);
    up.fillStyle = "#303030"; up.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      const x = rand() * 256, y = rand() * 256, a = rand() * TAU, v = 190 + rand() * 65;
      for (const p of [g, up]) {
        p.save(); p.translate(x, y); p.rotate(a);
        p.fillStyle = p === g ? `rgb(${v},${v - 4},${v - 12})` : `rgba(255,255,255,${0.3 + rand() * 0.5})`;
        p.beginPath(); p.ellipse(0, 0, 5.4, 3, 0, 0, TAU); p.fill();
        p.restore();
      }
    }
  }, { seed: 23, bumps: 4, tile: [3, 3] });
}

/** Creases in plastic film, laid over every pouch. */
export function foil(): THREE.Texture {
  return relief(256, 300, (up, rand) => {
    for (let i = 0; i < 46; i++) {
      const top = rand() > 0.5, x = rand() * 256, y = top ? 18 : 282, dir = top ? 1 : -1, len = 30 + rand() * 110;
      for (const [w, a] of [[9, 0.07], [5, 0.1], [2, 0.16]] as const) {
        up.strokeStyle = `rgba(${i % 2 ? "255,255,255" : "0,0,0"},${a})`; up.lineWidth = w;
        up.beginPath(); up.moveTo(x, y); up.quadraticCurveTo(x + (rand() - 0.5) * 26, y + dir * len * 0.5, x + (rand() - 0.5) * 60, y + dir * len); up.stroke();
      }
    }
    for (let i = 0; i < 26; i++) { const x = rand() * 256, y = rand() * 300, r = 14 + rand() * 40; const f = up.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${rand() > 0.5 ? "255,255,255" : "0,0,0"},.2)`); f.addColorStop(1, "rgba(0,0,0,0)"); up.fillStyle = f; up.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let x = 0; x < 256; x += 6) { up.fillStyle = "rgba(0,0,0,.55)"; up.fillRect(x, 0, 3, 17); up.fillRect(x, 283, 3, 17); }
  }, { seed: 14, bumps: 2.4 });
}

/** One small sachet: crimped edges, a round of colour and a fold of light. */
export function sachet(): Surface {
  return surface(96, 88, (g, up, dull) => {
    dull.fillStyle = "#4a4a4a"; dull.fillRect(0, 0, 96, 88);
    const f = g.createLinearGradient(0, 0, 96, 0);
    f.addColorStop(0, "#c9c9c9"); f.addColorStop(0.3, "#fff"); f.addColorStop(1, "#b4b4b4");
    g.fillStyle = f; g.fillRect(0, 0, 96, 88);
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(0, 0, 96, 3); g.fillRect(0, 85, 96, 3);
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(48, 46, 34, 19, -0.2, 0, TAU); g.fill();
    g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(28, 40, 40, 6); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(32, 50, 30, 4);
    const b = up.createRadialGradient(48, 44, 4, 48, 44, 46); b.addColorStop(0, "#f0f0f0"); b.addColorStop(1, "#505050"); up.fillStyle = b; up.fillRect(0, 8, 96, 72);
  }, { seed: 3, bumps: 2, size: 2 });
}

/** Enamel paint on a tin board: letters stand a little proud, corners have started to rust. */
function lettering(w: number, h: number, words: string, font: string, size: number, [top, base, edge, shade, ink]: [string, string, string, string, string], seed: number): Surface {
  return surface(w, h, (g, up, dull, rand) => {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, top); f.addColorStop(1, base);
    g.fillStyle = f; g.fillRect(0, 0, w, h);
    dull.fillStyle = "#6c6c6c"; dull.fillRect(0, 0, w, h);
    const line = h * 0.028;
    for (const [p, c] of [[g, edge], [up, "#c8c8c8"]] as const) { p.strokeStyle = c; p.lineWidth = line; p.strokeRect(line * 2.2, line * 2.2, w - line * 4.4, h - line * 4.4); }
    for (const p of [g, up]) { p.textAlign = "center"; p.textBaseline = "middle"; p.font = `${size}px ${font}, "Kohinoor Devanagari", "Noto Sans Devanagari", sans-serif`; }
    g.fillStyle = shade; g.fillText(words, w / 2 + size * 0.045, h * 0.535 + size * 0.045, w * 0.92);
    g.fillStyle = ink; g.fillText(words, w / 2, h * 0.535, w * 0.92);
    up.fillStyle = "#d8d8d8"; up.fillText(words, w / 2, h * 0.535, w * 0.92);
    grime(g, rand, w, h, 46, 0.09, h * 0.5);
    for (let i = 0; i < 60; i++) { const x = rand() * w, y = rand() > 0.5 ? rand() * 14 : h - rand() * 14; g.fillStyle = `rgba(120,62,28,${0.2 + rand() * 0.4})`; g.beginPath(); g.ellipse(x, y, 2 + rand() * 16, 2 + rand() * 7, 0, 0, TAU); g.fill(); dull.fillStyle = "rgba(255,255,255,.7)"; dull.fillRect(x - 8, y - 4, 18, 8); }
    for (let i = 0; i < 26; i++) { const x = rand() * w, k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, `rgba(30,22,14,${0.06 + rand() * 0.14})`); k.addColorStop(1, "rgba(30,22,14,0)"); g.fillStyle = k; g.fillRect(x, 0, 2 + rand() * 12, h); }
    specks(up, rand, w, h, 3000, "rgba(255,255,255,.12)", "rgba(0,0,0,.14)", 2.4);
  }, { seed, bumps: 1.6 });
}
export const signboard = (font: string) => lettering(2048, 384, "माल मिलाओ किराना", font, 232, ["#10665a", "#0a473d", "#f4b52a", "#04201b", "#ffcf4d"], 7);
/** The neighbours. Plain words for a trade, not any real shop. */
export const neighbour = (words: string, font: string, colours: [string, string, string, string, string], seed: number) => lettering(1024, 176, words, font, 104, colours, seed);

export function carton(label: string, colour: string): Surface {
  return surface(256, 256, (g, up, dull, rand) => {
    g.fillStyle = "#b4875a"; g.fillRect(0, 0, 256, 256);
    dull.fillStyle = "#f0f0f0"; dull.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 6) { up.fillStyle = "rgba(255,255,255,.1)"; up.fillRect(x, 0, 3, 256); g.fillStyle = "rgba(80,50,24,.05)"; g.fillRect(x, 0, 3, 256); }
    grime(g, rand, 256, 256, 26, 0.16, 80);
    specks(g, rand, 256, 256, 900, "rgba(230,196,150,.35)", "rgba(80,50,26,.3)", 1.6);
    g.fillStyle = "rgba(226,200,150,.8)"; g.fillRect(108, 0, 40, 256); dull.fillStyle = "#565656"; dull.fillRect(108, 0, 40, 256);
    up.fillStyle = "rgba(255,255,255,.24)"; up.fillRect(108, 0, 40, 256);
    g.globalAlpha = 0.93; g.fillStyle = colour; g.fillRect(22, 78, 212, 92); g.globalAlpha = 1;
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "700 46px sans-serif"; g.fillText(label, 128, 126);
    g.fillStyle = "rgba(60,36,16,.55)"; g.fillRect(24, 186, 70, 5); g.fillRect(24, 197, 48, 5);
    for (let i = 0; i < 4; i++) { g.fillRect(196 + (i % 2) * 20, 186 + Math.floor(i / 2) * 18, 13, 13); }
    for (const p of [g, up]) { p.strokeStyle = p === g ? "rgba(66,40,18,.6)" : "rgba(0,0,0,.7)"; p.lineWidth = 4; p.strokeRect(0, 0, 256, 256); }
    for (let i = 0; i < 34; i++) { g.fillStyle = "rgba(236,208,166,.6)"; const e = rand() > 0.5; g.fillRect(e ? rand() * 256 : rand() > 0.5 ? 0 : 252, e ? (rand() > 0.5 ? 0 : 252) : rand() * 256, 3 + rand() * 6, 3); }
  }, { seed: label.length + 2, bumps: 2 });
}

export function tag(text: string, finished: boolean, font: string): THREE.Texture {
  return picture(512, 72, (g, rand) => {
    g.fillStyle = finished ? "#c22336" : "#f7f4ea"; g.fillRect(0, 0, 512, 72);
    grime(g, rand, 512, 72, 12, 0.08, 60);
    g.fillStyle = finished ? "#fff" : "#14211f"; g.textBaseline = "middle"; g.font = `600 44px ${font}, sans-serif`;
    g.fillText(text, 16, 40, 480);
  }).map;
}

/** The code on the counter stand is a drawing. The working code is on the Bahi page. */
export function counterCard(font: string): Surface {
  return picture(256, 340, (g, rand) => {
    g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 340);
    g.fillStyle = "#ffb81c"; g.fillRect(0, 0, 256, 70);
    g.fillStyle = "#14211f"; g.textAlign = "center"; g.font = `40px ${font}, sans-serif`; g.fillText("बोलो जी", 128, 50);
    for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) if (rand() > 0.5) g.fillRect(34 + x * 11, 100 + y * 11, 11, 11);
    for (const [x, y] of [[0, 0], [12, 0], [0, 12]]) {
      g.fillStyle = "#fff"; g.fillRect(34 + x * 11, 100 + y * 11, 55, 55);
      g.fillStyle = "#14211f"; g.fillRect(34 + x * 11, 100 + y * 11, 50, 50);
      g.fillStyle = "#fff"; g.fillRect(42 + x * 11, 108 + y * 11, 34, 34);
      g.fillStyle = "#14211f"; g.fillRect(49 + x * 11, 115 + y * 11, 20, 20);
    }
  }, 12);
}

/* See-through patches */

/** Rain running down from a sill. */
export const streaks = () => decal(256, 256, (g, rand: Rand) => {
  for (let i = 0; i < 54; i++) {
    const x = 14 + rand() * 228, h = 60 + rand() * 190, w = 1.5 + rand() * 9, f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, `rgba(46,38,30,${0.1 + rand() * 0.26})`); f.addColorStop(1, "rgba(46,38,30,0)");
    g.fillStyle = f; g.fillRect(x, 0, w, h);
  }
}, 31);
/** Mud splashed along the foot of a wall. */
export const splash = () => decal(512, 128, (g, rand) => {
  const f = g.createLinearGradient(0, 128, 0, 0); f.addColorStop(0, "rgba(64,50,36,.72)"); f.addColorStop(0.45, "rgba(78,62,46,.26)"); f.addColorStop(1, "rgba(78,62,46,0)");
  g.fillStyle = f; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 420; i++) { const y = 128 - Math.pow(rand(), 2) * 120; g.fillStyle = `rgba(58,44,32,${0.1 + rand() * 0.3})`; g.beginPath(); g.ellipse(rand() * 512, y, 1 + rand() * 4, 1 + rand() * 3, 0, 0, TAU); g.fill(); }
}, 33);
/** The soft dark patch under anything that stands on the ground. */
export const under = () => decal(128, 128, (g) => {
  const f = g.createRadialGradient(64, 64, 6, 64, 64, 63); f.addColorStop(0, "rgba(14,10,8,.85)"); f.addColorStop(0.45, "rgba(14,10,8,.5)"); f.addColorStop(1, "rgba(14,10,8,0)");
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
});
/** A handbill, printed plainly and half washed off. */
export const poster = (words: [string, string], paper: string, ink: string, font: string, seed: number) => decal(256, 340, (g, rand) => {
  g.save(); blob(g, rand, 128, 170, 176, 1.25); g.clip();
  g.fillStyle = paper; g.fillRect(6, 6, 244, 328);
  g.fillStyle = ink; g.fillRect(6, 6, 244, 74); g.textAlign = "center"; g.textBaseline = "middle";
  g.fillStyle = paper; g.font = `46px ${font}, sans-serif`; g.fillText(words[0], 128, 48, 220);
  g.fillStyle = ink; g.font = `38px ${font}, sans-serif`; g.fillText(words[1], 128, 142, 220);
  for (let i = 0; i < 6; i++) g.fillRect(40, 190 + i * 20, 90 + rand() * 90, 6);
  grime(g, rand, 256, 340, 30, 0.2, 90);
  g.restore();
}, seed);

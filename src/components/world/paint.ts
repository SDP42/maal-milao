import * as THREE from "three";

/** Every surface is painted here in code. No photos, models or brand artwork. */
function board(w: number, h: number, draw: (g: CanvasRenderingContext2D, rand: () => number) => void, seed = 1) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let s = seed * 9301 + 49297;
  draw(c.getContext("2d")!, () => (s = (s * 9301 + 49297) % 233280) / 233280);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const grime = (g: CanvasRenderingContext2D, rand: () => number, w: number, h: number, n: number, dark = 0.05) => {
  for (let i = 0; i < n; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 90;
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(${rand() > 0.6 ? "255,250,235" : "40,32,26"},${dark * (0.4 + rand())})`);
    f.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
};

/** A lime-washed upper storey with grilled windows and rain streaks. */
export function facade(colour: string, seed: number, cols: number, rows: number) {
  return board(cols * 220, rows * 260, (g, rand) => {
    const w = cols * 220;
    const h = rows * 260;
    g.fillStyle = colour;
    g.fillRect(0, 0, w, h);
    grime(g, rand, w, h, 70, 0.1);
    for (let i = 0; i < 46; i++) {
      const x = rand() * w;
      const y = Math.floor(rand() * rows) * 260 + 190 * rand();
      const f = g.createLinearGradient(0, y, 0, y + 170);
      f.addColorStop(0, "rgba(38,30,24,.24)");
      f.addColorStop(1, "rgba(38,30,24,0)");
      g.fillStyle = f;
      g.fillRect(x, y, 2 + rand() * 9, 170);
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * 220 + 58;
      const y = r * 260 + 58;
      g.fillStyle = "rgba(255,255,255,.5)";
      g.fillRect(x - 9, y - 9, 122, 150);
      g.fillStyle = "#1d2527";
      g.fillRect(x, y, 104, 132);
      const curtain = ["#7e9c93", "#b78a55", "#8b4a4a", "#5f7690"][Math.floor(rand() * 4)];
      g.fillStyle = curtain;
      g.globalAlpha = 0.55;
      g.fillRect(x, y, 30 + rand() * 40, 132);
      g.globalAlpha = 1;
      g.strokeStyle = "rgba(225,228,222,.75)";
      g.lineWidth = 3;
      for (let k = 1; k < 7; k++) { g.beginPath(); g.moveTo(x + k * 15, y); g.lineTo(x + k * 15, y + 132); g.stroke(); }
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x, y + k * 33); g.lineTo(x + 104, y + k * 33); g.stroke(); }
      g.fillStyle = "rgba(20,16,12,.35)";
      g.fillRect(x - 14, y + 141, 132, 6);
    }
  }, seed);
}

export function shutter(colour: string, seed = 3) {
  return board(256, 512, (g, rand) => {
    g.fillStyle = colour;
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 16) {
      const f = g.createLinearGradient(0, y, 0, y + 16);
      f.addColorStop(0, "rgba(255,255,255,.2)");
      f.addColorStop(0.45, "rgba(255,255,255,0)");
      f.addColorStop(1, "rgba(0,0,0,.42)");
      g.fillStyle = f;
      g.fillRect(0, y, 256, 16);
    }
    grime(g, rand, 256, 512, 26, 0.13);
  }, seed);
}

export function road() {
  const t = board(1024, 1024, (g, rand) => {
    g.fillStyle = "#6d6a64";
    g.fillRect(0, 0, 1024, 1024);
    grime(g, rand, 1024, 1024, 160, 0.13);
    for (let i = 0; i < 15000; i++) {
      g.fillStyle = rand() > 0.5 ? "rgba(255,250,238,.13)" : "rgba(20,18,16,.2)";
      g.fillRect(rand() * 1024, rand() * 1024, 1 + rand() * 2.4, 1 + rand() * 2.4);
    }
    g.strokeStyle = "rgba(28,25,22,.4)";
    for (let i = 0; i < 9; i++) {
      let x = rand() * 1024;
      let y = rand() * 1024;
      g.lineWidth = 1 + rand() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 12; k++) g.lineTo((x += (rand() - 0.5) * 90), (y += (rand() - 0.3) * 60));
      g.stroke();
    }
  }, 5);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 4);
  return t;
}

/** Kota stone slabs for the step in front of the shop. */
export function stone() {
  const t = board(512, 512, (g, rand) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 118 + rand() * 26;
      g.fillStyle = `rgb(${v},${v + 9},${v + 2})`;
      g.fillRect(x * 128, y * 128, 128, 128);
      g.strokeStyle = "rgba(45,50,46,.65)";
      g.lineWidth = 3;
      g.strokeRect(x * 128, y * 128, 128, 128);
    }
    grime(g, rand, 512, 512, 50, 0.1);
  }, 8);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function wood(tone = "#7a4a2a") {
  const t = board(512, 256, (g, rand) => {
    g.fillStyle = tone;
    g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 130; i++) {
      g.strokeStyle = rand() > 0.5 ? "rgba(35,18,8,.17)" : "rgba(255,210,160,.09)";
      g.lineWidth = 0.6 + rand() * 2.4;
      const y = rand() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(170, y + (rand() - 0.5) * 22, 340, y + (rand() - 0.5) * 22, 512, y + (rand() - 0.5) * 10);
      g.stroke();
    }
  }, 4);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function awning() {
  const t = board(512, 256, (g, rand) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#efe9dc" : "#1c6a5b"; g.fillRect(i * 32, 0, 32, 256); }
    grime(g, rand, 512, 256, 40, 0.13);
  }, 6);
  return t;
}

/** One small sachet: crimped edges, a round of colour and a fold of light. */
export function sachet() {
  return board(96, 88, (g) => {
    const f = g.createLinearGradient(0, 0, 96, 0);
    f.addColorStop(0, "#d8d8d8"); f.addColorStop(0.35, "#fff"); f.addColorStop(1, "#c4c4c4");
    g.fillStyle = f; g.fillRect(0, 0, 96, 88);
    g.fillStyle = "rgba(0,0,0,.4)"; g.fillRect(0, 0, 96, 3); g.fillRect(0, 85, 96, 3);
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(48, 46, 36, 20, -0.2, 0, 7); g.fill();
    g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(28, 42, 40, 7);
  }, 3);
}

/** The hand-painted board over the shop. */
export function signboard(font: string) {
  return board(2048, 384, (g, rand) => {
    const f = g.createLinearGradient(0, 0, 0, 384);
    f.addColorStop(0, "#0f6152");
    f.addColorStop(1, "#0a473d");
    g.fillStyle = f;
    g.fillRect(0, 0, 2048, 384);
    g.strokeStyle = "#f4b52a";
    g.lineWidth = 10;
    g.strokeRect(22, 22, 2004, 340);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `230px ${font}, "Kohinoor Devanagari", sans-serif`;
    g.fillStyle = "#06251f";
    g.fillText("माल मिलाओ किराना", 1030, 208);
    g.fillStyle = "#ffcf4d";
    g.fillText("माल मिलाओ किराना", 1020, 198);
    grime(g, rand, 2048, 384, 30, 0.06);
  }, 7);
}

export function carton(label: string, colour: string) {
  return board(256, 256, (g, rand) => {
    g.fillStyle = "#b98a58";
    g.fillRect(0, 0, 256, 256);
    grime(g, rand, 256, 256, 14, 0.1);
    g.fillStyle = "rgba(232,212,170,.75)";
    g.fillRect(110, 0, 36, 256);
    g.fillStyle = colour;
    g.fillRect(22, 78, 212, 92);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 46px sans-serif`;
    g.fillText(label, 128, 126);
    g.strokeStyle = "rgba(60,36,16,.5)";
    g.strokeRect(1, 1, 254, 254);
  }, label.length + 2);
}

export function tag(text: string, finished: boolean, font: string) {
  return board(512, 72, (g) => {
    g.fillStyle = finished ? "#c22336" : "#f7f4ea";
    g.fillRect(0, 0, 512, 72);
    g.fillStyle = finished ? "#fff" : "#14211f";
    g.textBaseline = "middle";
    g.font = `600 44px ${font}, sans-serif`;
    g.fillText(text, 16, 40, 480);
  });
}

/** The code on the counter stand is a drawing. The working code is on the Bahi page. */
export function counterCard(font: string) {
  return board(256, 340, (g, rand) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 256, 340);
    g.fillStyle = "#ffb81c";
    g.fillRect(0, 0, 256, 70);
    g.fillStyle = "#14211f";
    g.textAlign = "center";
    g.font = `40px ${font}, sans-serif`;
    g.fillText("बोलो जी", 128, 50);
    for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) if (rand() > 0.5) g.fillRect(34 + x * 11, 100 + y * 11, 11, 11);
    for (const [x, y] of [[0, 0], [12, 0], [0, 12]]) {
      g.fillStyle = "#fff"; g.fillRect(34 + x * 11, 100 + y * 11, 55, 55);
      g.fillStyle = "#14211f"; g.fillRect(34 + x * 11, 100 + y * 11, 50, 50);
      g.fillStyle = "#fff"; g.fillRect(42 + x * 11, 108 + y * 11, 34, 34);
      g.fillStyle = "#14211f"; g.fillRect(49 + x * 11, 115 + y * 11, 20, 20);
    }
  }, 12);
}

// Our own trained Hindi model, running on this device. No sound leaves the phone. Made by training/export.py.
import * as ort from "/ears/ort.wasm.min.mjs";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "/ears/";
const LONG = 160000; // 10 seconds at 16 kHz
let ready = null;

const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r; };
const load = () => (ready ??= (async () => {
  const [hear, write, pieces] = await Promise.all([get("/ears/hear.onnx").then((r) => r.arrayBuffer()), get("/ears/write.onnx").then((r) => r.arrayBuffer()), get("/ears/pieces.json").then((r) => r.json())]);
  const open = (bytes) => ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  return { hear: await open(hear), write: await open(write), pieces };
})().catch((e) => { ready = null; throw e; }));

async function hear(sound) {
  const { hear, write, pieces } = await load();
  const clip = new Float32Array(LONG);
  clip.set(sound.subarray(0, LONG));
  const { heard } = await hear.run({ sound: new ort.Tensor("float32", clip, [1, LONG]) });
  let past = new ort.Tensor("float32", new Float32Array(0), [pieces.layers, 2, 1, pieces.heads, 0, pieces.size]);
  const bytes = [];
  let last = 0, sum = 0, steps = 0, low = 0;
  for (let at = 0; at < 90; at++) {
    const piece = at < 4 ? pieces.start[at] : last;
    const out = await write.run({ piece: new ort.Tensor("int64", BigInt64Array.of(BigInt(piece)), [1]), at: new ort.Tensor("int64", BigInt64Array.of(BigInt(at)), [1]), past, heard });
    past = out.grown;
    if (at < 3) continue;
    const next = out.next.data;
    last = pieces.end;
    for (let i = 0; i < next.length; i++) if (!pieces.start.includes(i) && next[i] > next[last]) last = i;
    sum += next[last]; steps++; low = Math.min(low, next[last]);
    if (last === pieces.end) break;
    bytes.push(...pieces.pieces[last]);
  }
  return { text: new TextDecoder().decode(new Uint8Array(bytes)).replace(/\uFFFD/g, "").trim(), sure: Math.exp(sum / steps), low: Math.exp(low) };
}

// One at a time, in order.
let line = Promise.resolve();
self.onmessage = ({ data }) => {
  line = line.then(async () => {
    try { self.postMessage({ id: data.id, ok: data.sound ? await hear(data.sound) : (await load(), true) }); }
    catch (e) { self.postMessage({ id: data.id, error: String(e?.message ?? e) }); }
  });
};

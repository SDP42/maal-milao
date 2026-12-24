import type { LangId } from "@/lib/i18n/langs";
import { cutLong, RATE } from "@/lib/speech/vad";

/** What our own model heard, on this device. `sure` is the average over the line, `low` its weakest piece, 0 to 1. */
export interface Here { text: string; sure: number; low: number }
/** Our model was trained on Hindi with English shop words, and nothing else. */
const OPEN = true;
export const knows = (lang: LangId) => OPEN && (lang === "hinglish" || lang === "hi-IN");
export type EarState = "off" | "loading" | "ready" | "failed";

// Chosen on the choosing sets only. See training/README.md.
export const SURE = 0.96;
export const LOW = 0.7;
/** Is this line clear enough to act on without a second opinion? */
export const isSure = (h: Here) => !!h.text && h.sure >= SURE && h.low >= LOW;

/** Good enough to read back and ask about when nobody else can listen, but never to write on its own. */
export const isFair = (h: Here) => !!h.text && h.sure >= 0.9 && h.low >= 0.5;

let worker: Worker | null = null;
let state: EarState = "off";
let nextId = 0;
const waiting = new Map<number, { yes: (v: unknown) => void; no: (e: Error) => void }>();
const listeners = new Set<() => void>();
const set = (s: EarState) => { state = s; listeners.forEach((l) => l()); };
let own = false;
/** Whether the last line was heard by this device alone. */
export const heardHere = () => own;
export const markHere = (v: boolean) => { if (v !== own) { own = v; listeners.forEach((l) => l()); } };
export const earState = () => state;
let offered = false;
/** True once the online AI could not hear a line that this device could have heard itself. */
export const earsOffered = () => offered;
export const offerEars = () => { if (!offered && typeof Worker !== "undefined") { offered = true; listeners.forEach((l) => l()); } };
export const onEarState = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

function send(sound?: Float32Array): Promise<unknown> {
  return new Promise((yes, no) => {
    const id = nextId++;
    waiting.set(id, { yes, no });
    worker!.postMessage({ id, sound });
  });
}

/** Downloads the model once (kept for offline use) and gets it ready. */
export async function openEars() {
  if (state === "ready" || state === "loading" || typeof Worker === "undefined") return;
  set("loading");
  try {
    worker ??= new Worker("/ears/worker.js", { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<{ id: number; ok?: unknown; error?: string }>) => {
      const w = waiting.get(data.id);
      waiting.delete(data.id);
      if (data.error) w?.no(new Error(data.error)); else w?.yes(data.ok);
    };
    worker.onerror = () => { waiting.forEach((w) => w.no(new Error("ears"))); waiting.clear(); worker?.terminate(); worker = null; set("failed"); };
    await send();
    set("ready");
  } catch { set("failed"); }
}
export function closeEars() { worker?.terminate(); worker = null; waiting.forEach((w) => w.no(new Error("closed"))); waiting.clear(); set("off"); }

/** Any recording as 16 kHz mono sound. The browser does the converting. */
async function samples(clip: Blob): Promise<Float32Array> {
  return (await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await clip.arrayBuffer())).getChannelData(0);
}

/** Null when the model is not on this device, or cannot read the clip. */
export async function hearHere(clip: Blob): Promise<Here | null> {
  if (state !== "ready") return null;
  try {
    const parts: Here[] = [];
    for (const part of cutLong(await samples(clip))) parts.push((await send(part)) as Here);
    const said = parts.filter((p) => p.text);
    return { text: said.map((p) => p.text).join(", "), sure: Math.min(...parts.map((p) => p.sure)), low: Math.min(...parts.map((p) => p.low)) };
  } catch { return null; }
}

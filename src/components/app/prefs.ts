"use client";

import { useSyncExternalStore } from "react";
import type { LangId } from "@/lib/i18n/langs";
import type { Persona } from "@/lib/speech/lines";

export interface Prefs { voice: Persona; big: boolean; lang: LangId; /** Open the microphone when the app opens. */ wake: boolean; /** Write a clear cash or UPI sale as soon as it is said. */ auto: boolean }
const KEY = "maal-milao-prefs";
const START: Prefs = { voice: "busy", big: false, lang: "hinglish", wake: false, auto: true };
let cache: Prefs | null = null;
const listeners = new Set<() => void>();

function read(): Prefs {
  if (cache) return cache;
  try { cache = { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { cache = START; }
  return cache!;
}
export function setPrefs(next: Partial<Prefs>) {
  cache = { ...read(), ...next };
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* kept for this visit */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePrefs = () => useSyncExternalStore(subscribe, read, () => START);

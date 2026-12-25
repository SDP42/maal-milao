"use client";

import { useSyncExternalStore } from "react";
import type { LangId } from "@/lib/i18n/langs";
import type { Persona } from "@/lib/speech/lines";
import { onRehearse, rehearsing } from "@/lib/story/rehearse";

export interface Prefs { voice: Persona; big: boolean; lang: LangId; /** Open the microphone when the app opens. */ wake: boolean; /** Write a clear cash or UPI sale as soon as it is said. */ auto: boolean; /** Hear on this device first, with our own trained model. */ here: boolean; /** Answer in whichever language was spoken. */ follow: boolean; /** The language chosen by hand, if any. */ mine?: LangId; /** The one in use before the app followed the speaker. */ was?: LangId }
const KEY = "maal-milao-prefs";
const START: Prefs = { voice: "busy", big: false, lang: "hinglish", wake: false, auto: true, here: false, follow: true };
let cache: Prefs | null = null;
const listeners = new Set<() => void>();

function read(): Prefs {
  if (cache) return cache;
  if (rehearsing()) return (cache = { ...START, follow: false });
  try { cache = { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { cache = START; }
  return cache!;
}
export function setPrefs(next: Partial<Prefs>) {
  cache = { ...read(), ...next };
  if (!rehearsing()) try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* kept for this visit */ }
  listeners.forEach((l) => l());
}
onRehearse(() => { cache = null; listeners.forEach((l) => l()); });
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** True when someone has already set something on this phone. */
export const chosen = () => { try { return localStorage.getItem(KEY) !== null; } catch { return false; } };
/** For code outside a component. */
export const prefsNow = read;
export const usePrefs = () => useSyncExternalStore(subscribe, read, () => START);

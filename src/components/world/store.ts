"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Stack } from "@/components/scene/packs";

/** Places the camera can stand. */
export type Shot = "lane" | "tempo" | "count" | "bill" | "scale" | "shelves" | "door" | "night" | "desk";
/** The part of the screen that text and panels leave free. */
export type Free = "right" | "left" | "all" | "top" | "middle";
/** One shelf bay. `pieces` is the last arrival, never a claim about what is left. */
export interface Bay { id: string; label: string; color: string; pieces: number; finished: boolean }

export interface World { on: boolean; shot: Shot; free: Free; stacks: Stack[]; hasBill: boolean; bays: Bay[]; lit: string | null }

const START: World = { on: false, shot: "lane", free: "right", stacks: [], hasBill: false, bays: [], lit: null };
let world = START;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setWorld(next: Partial<World>) {
  if ((Object.keys(next) as (keyof World)[]).every((k) => world[k] === next[k])) return;
  world = { ...world, ...next };
  emit();
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useWorldState = () => useSyncExternalStore(subscribe, () => world, () => START);

/** A page describes what the lane should show. The same lane stays alive between pages. */
export function useWorld(next: Partial<World>) {
  useEffect(() => { setWorld({ on: true, ...next }); });
  useEffect(() => () => setWorld({ on: false }), []);
}

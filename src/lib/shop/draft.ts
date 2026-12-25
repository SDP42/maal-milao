import type { Owed } from "@/lib/engine/check";
import type { Bill, CountLine } from "@/lib/engine/types";
import { rehearsing } from "@/lib/story/rehearse";
import { which, type Which } from "./book";
import type { Fixed } from "./deals";
import type { Seen } from "./packet";

/**
 * A delivery that is half done. It is kept on this phone, because a question to Munshi turns the page, and a cheap phone
 * often restarts the browser while its camera is open. Nothing here is in the book yet.
 */
export interface Draft { at: number; shop: Which; counts: CountLine[]; countDone: boolean; bill: Bill | null; proof: string | null; packs: Record<string, number | undefined>; from: string | null; fixed: Fixed; /** Packets shown to the camera, and what goes back. */ seen?: Record<string, Seen>; back?: Back; /** Old claims taken off this bill. */ owed?: Owed[] }
export type Back = Record<string, { pieces: number; date: string | null }>;
const KEY = "maal-milao-delivery-v1";
/** Goods are checked while the van waits. Anything older belongs to another delivery. */
export const FRESH_MS = 2 * 3_600_000;

let half = false;
/** True while goods are being checked, so an answer is shown there and does not turn the page. */
export const checking = () => half && !rehearsing();

export function keepDraft(d: Omit<Draft, "at" | "shop"> | null, now = Date.now()) {
  half = !!d;
  if (rehearsing()) return;
  try { if (d) localStorage.setItem(KEY, JSON.stringify({ ...d, at: now, shop: which() })); else localStorage.removeItem(KEY); } catch { /* the check still works, it is only not kept */ }
}
export function readDraft(now = Date.now()): Draft | null {
  if (rehearsing()) return null;
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as Draft | null;
    return d && Array.isArray(d.counts) && d.shop === which() && now - d.at < FRESH_MS && now >= d.at ? d : null;
  } catch { return null; }
}
/** The page is gone, but the half-done delivery stays where it is. */
export const leaveDraft = () => { half = false; };

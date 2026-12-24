/** Everything this app keeps on a device starts with this. */
const MINE = "maal-milao";
const BOOKS = ["maal-milao-book-v4", "maal-milao-own-v1"];
/** The private keys of the two shops' inboxes. */
export const KEYS = ["maal-milao-shop-key", "maal-milao-shop-key-own"];
type Shelf = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
const names = (s: Shelf) => Array.from({ length: s.length }, (_, i) => s.key(i)!).filter((k) => k.startsWith(MINE));

/** One file with both shops, the settings and the private keys of the shop's inbox. The owner keeps it. */
export const makeCopy = (s: Shelf, now = new Date()) => JSON.stringify({ app: MINE, v: 1, at: now.toISOString(), data: Object.fromEntries(names(s).map((k) => [k, s.getItem(k)!])) });

const isBook = (text: string) => { try { const b = JSON.parse(text) as Record<string, unknown>; return ["deliveries", "payments", "finished"].every((k) => Array.isArray(b[k])); } catch { return false; } };
/** The saved entries, or null when the file is not a copy made by this app. */
export function readCopy(text: string): Record<string, string> | null {
  try {
    const c = JSON.parse(text) as { app?: unknown; v?: unknown; data?: Record<string, unknown> };
    if (c.app !== MINE || c.v !== 1 || !c.data) return null;
    const all = Object.entries(c.data);
    if (!all.length || all.some(([k, v]) => !k.startsWith(MINE) || typeof v !== "string" || (BOOKS.includes(k) && !isBook(v)))) return null;
    return c.data as Record<string, string>;
  } catch { return null; }
}
/** Puts a copy in place of what is here. If the device has no room, what was here stays. */
export function putBack(s: Shelf, data: Record<string, string>): boolean {
  const old = Object.fromEntries(names(s).map((k) => [k, s.getItem(k)!]));
  const fill = (d: Record<string, string>) => { names(s).forEach((k) => s.removeItem(k)); Object.entries(d).forEach(([k, v]) => s.setItem(k, v)); };
  try { fill(data); return true; } catch { fill(old); return false; }
}
export const wipe = (s: Shelf) => names(s).forEach((k) => s.removeItem(k));

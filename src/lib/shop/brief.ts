import { LABEL } from "@/lib/engine/loose";
import { normalise } from "@/lib/engine/match";
import { J, N, T } from "@/lib/i18n/say";
import type { Measure, Product } from "@/lib/engine/types";
import type { Line } from "@/lib/speech/lines";
import { dues, incoming, type Book } from "./book";
import type { Feedback } from "./feedback";

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const DAY = 86_400_000;
export const daysTo = (due: string, now: Date) => {
  const today = new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  return Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
};

export interface OrderLine { item: string; productId: string | null; pieces: number; unit?: Measure; why: string }
export interface Order { supplier: string; lines: OrderLine[] }

/** What to ask each supplier for: finished items, with the last arrival as a first guess at the quantity. */
export function orders(book: Book, feedback: Feedback[]): Order[] {
  const list: Order[] = [];
  for (const g of incoming(book).filter((i) => i.finished)) {
    const asked = feedback.filter((f) => f.kind === "not_found" && f.item && normalise(g.item).includes(normalise(f.item))).length;
    const line = { item: g.item, productId: g.productId, pieces: g.pieces, ...(g.unit ? { unit: g.unit } : {}), why: asked ? `Khatam, ${asked} grahak ne maanga` : "Khatam" };
    const row = list.find((o) => normalise(o.supplier) === normalise(g.supplier));
    if (row) row.lines.push(line); else list.push({ supplier: g.supplier, lines: [line] });
  }
  return list;
}
export const orderText = (o: Order) => `Namaste ${o.supplier}, yeh maal bhejna hai:\n${o.lines.filter((l) => l.pieces > 0).map((l) => `${l.item}: ${l.pieces}${l.unit ? ` ${LABEL[l.unit]}` : ""}`).join("\n")}\nDhanyavaad.`;

/** The morning summary. Every part comes from the book; an empty part is left out. */
export function brief(book: Book, feedback: Feedback[], waiting: number, products: Product[], now: Date): Line {
  const hi: string[] = [];
  const show: string[] = [];
  const name = (item: string) => N(products.find((p) => p.name === item)?.aliases.find((a) => /[\u0900-\u097F]/.test(a)) ?? item, item);
  if (waiting) { hi.push(T`${waiting} गिनती आपकी मंज़ूरी के लिए रुकी है।`); show.push(`${waiting} ginti aapki manzoori ke liye ruki hai.`); }
  const next = dues(book).find((d) => d.next);
  if (next?.next) {
    const n = daysTo(next.next, now);
    const when = n < 0 ? [T`तारीख़ ${-n} दिन पहले निकल गई`, `tareekh ${-n} din pehle nikal gayi`] : n === 0 ? ["आज देने हैं", "aaj dene hain"] : n === 1 ? ["कल तक देने हैं", "kal tak dene hain"] : [T`${n} दिन में देने हैं`, `${n} din mein dene hain`];
    hi.push(T`${next.supplier} के ${next.amount} रुपये, ${when[0]}।`);
    show.push(`${next.supplier} ke ${rs(next.amount)}, ${when[1]}.`);
  }
  const gone = incoming(book).filter((i) => i.finished);
  if (gone.length) { hi.push(T`${J(gone.map((g) => name(g.item)))} मंगाना है।`); show.push(`${gone.map((g) => g.item).join(", ")} mangana hai.`); }
  const bad = feedback.filter((f) => (f.kind === "damaged" || f.kind === "expired") && now.getTime() - Date.parse(f.at) < 7 * DAY);
  if (bad.length) { hi.push(T`इस हफ़्ते ${bad.length} ग्राहक ने ख़राब माल बताया।`); show.push(`Is hafte ${bad.length} grahak ne kharab maal bataya.`); }
  return hi.length ? { hi: T`नमस्ते। ${J(hi, " ")}`, show: show.join(" ") } : { hi: "नमस्ते। आज कोई काम बाकी नहीं है।", show: "Aaj koi kaam baaki nahi hai." };
}

export interface Record_ { supplier: string; deliveries: number; short: number; rupees: number; rates: { item: string; from: number; to: number; at: string }[] }

/** What the book shows about each supplier. Counts only, no score and no label. */
export function records(book: Book): Record_[] {
  const list: (Record_ & { seen: Map<string, number> })[] = [];
  for (const d of [...book.deliveries].filter((x) => !x.opening).sort((a, b) => a.at.localeCompare(b.at))) {
    let r = list.find((x) => normalise(x.supplier) === normalise(d.supplier));
    if (!r) list.push((r = { supplier: d.supplier, deliveries: 0, short: 0, rupees: 0, rates: [], seen: new Map() }));
    r.deliveries++;
    const short = d.issues.filter((i) => i.kind === "short");
    if (short.length) r.short++;
    r.rupees = Math.round((r.rupees + short.reduce((n, i) => n + (i.rupees ?? 0), 0)) * 100) / 100;
    for (const i of d.items) {
      if (i.rate === null) continue;
      const key = i.productId ?? normalise(i.item);
      const old = r.seen.get(key);
      if (old !== undefined && old !== i.rate) r.rates.unshift({ item: i.item, from: old, to: i.rate, at: d.at });
      r.seen.set(key, i.rate);
    }
  }
  return list.map(({ supplier, deliveries, short, rupees, rates }) => ({ supplier, deliveries, short, rupees, rates })).sort((a, b) => b.deliveries - a.deliveries);
}

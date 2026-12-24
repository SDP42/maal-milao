import { words } from "@/lib/engine/count";
import { closeness, matchProduct, normalise } from "@/lib/engine/match";
import { readNumber } from "@/lib/engine/numbers";
import type { Bill, Product } from "@/lib/engine/types";
import { N, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { TOLD, type Book, type Delivery } from "./book";

/** Opening a real shop by talking. The AI only splits the sentence into fields; a figure nobody said is thrown away here. */
export interface DraftItem { id: string; name: string; hindi: string | null; buy: number | null; sell: number | null; pieces: number | null; pack: number | null; from: string | null }
export interface Money { who: string; side: "supplier" | "customer"; amount: number }
export interface Draft { name: string; items: DraftItem[]; money: Money[]; skipped: string[]; moneyAsked: boolean }
export const EMPTY: Draft = { name: "", items: [], money: [], skipped: [], moneyAsked: false };

export interface Said { items: { name: string; hindi?: string | null; buy?: number | null; sell?: number | null; pieces?: number | null; boxes?: number | null; pack?: number | null; from?: string | null }[]; money: Money[] }

/** Every number that can be read out of the words, from any starting point. */
export function spokenNumbers(text: string): Set<number> {
  const w = words(text);
  const all = new Set<number>();
  w.forEach((_, i) => { const n = readNumber(w, i); if (n) all.add(n.value); });
  // "1kg" arrives as one word.
  for (const m of text.matchAll(/\d+(?:\.\d+)?/g)) all.add(Number(m[0]));
  return all;
}
const HALF = /(^|\s)(aadha|adha|half|आधा|पाव|paav|pav|quarter)(?=\s|$)/i;
const SIZE = /\s*(\d+(?:\.\d+)?)\s*(kg|kilo|g|gm|gram|l|ltr|litre|ml)\b\.?/i;
const heardName = (name: string, text: string) => name.split(/\s+/).some((w) => w.length > 2 && !/\d/.test(w) && words(text).some((t) => closeness(t, w) >= 0.7));

/** Keeps what was really said. Anything else becomes a blank, and a blank is asked about. */
export function grounded(said: Said, text: string): Said {
  const n = spokenNumbers(text);
  const real = (x?: number | null) => (x != null && x > 0 && n.has(x) ? x : null);
  return {
    items: said.items.filter((i) => heardName(i.name, text) || (!!i.hindi && heardName(i.hindi, text))).map((i) => {
      const size = i.name.match(SIZE);
      const pack = real(i.pack);
      const boxes = real(i.boxes);
      return { ...i, name: (size && !n.has(Number(size[1])) && !HALF.test(text) ? i.name.replace(SIZE, "") : i.name).trim(), buy: real(i.buy), sell: real(i.sell), pack, pieces: real(i.pieces) ?? (boxes && pack ? boxes * pack : null) };
    }),
    money: said.money.filter((m) => real(m.amount) !== null && heardName(m.who, text)),
  };
}

const BUY = /^(khareed\w*|kharid\w*|kareed\w*|cost\w*|buy\w*|bought|खरीद\S*|ख़रीद\S*)$/i;
const SELL = /^(bik\w*|bech\w*|sell\w*|sold|बिक\S*|बेच\S*)$/i;
const COUNT = /^(packets?|packs?|pieces?|pcs|pc|nag|पैकेट|पीस|नग)$/i;
const UNIT: [RegExp, string][] = [[/^(kg|kilo|kilogram|किलो|केजी)$/i, "kg"], [/^(g|gm|gram|grams|ग्राम)$/i, "g"], [/^(l|litre|liter|ltr|लीटर)$/i, "L"], [/^(ml|एमएल)$/i, "ml"]];
const SKIP = new Set("mein me main में rupaye rupaya rupees rupee rs रुपये रुपए रुपया ka ke ki ko का के की को hai hain है हैं hoon हूं हूँ aur and और phir फिर karta karte करता करते daam price rate दाम रेट rakhe रखे pade पड़े stock mein".split(" "));

/** The same job without the internet, for sentences in the order we ask for: name, buying, selling, packets. */
export function readItems(text: string): Said {
  const items: Said["items"] = [];
  let now: { name: string[]; buy: number | null; sell: number | null; pieces: number | null; set: boolean } | null = null;
  let want: "buy" | "sell" | null = null;
  const close = () => { if (now?.name.length && now.set) items.push({ name: now.name.join(" "), buy: now.buy, sell: now.sell, pieces: now.pieces }); now = null; want = null; };
  const w = words(text);
  for (let i = 0; i < w.length; i++) {
    const n = readNumber(w, i);
    const glued = w[i].match(/^(\d+(?:\.\d+)?)(kg|g|gm|l|ml)$/i);
    if (glued && now) { now.name.push(glued[1] + (UNIT.find(([r]) => r.test(glued[2]))?.[1] ?? glued[2])); continue; }
    if (n && now) {
      let k = i + n.used;
      const unit = UNIT.find(([r]) => r.test(w[k] ?? ""));
      if (unit) { now.name.push(`${n.value}${unit[1]}`); i = k; continue; }
      if (COUNT.test(w[k] ?? "")) { now.pieces = n.value; now.set = true; i = k; continue; }
      i = k - 1;
      if (!want) { while (SKIP.has(w[k])) k++; if (BUY.test(w[k] ?? "")) want = "buy"; else if (SELL.test(w[k] ?? "")) want = "sell"; if (want) i = k; }
      if (want) { now[want] = n.value; now.set = true; }
      want = null;
      continue;
    }
    if (w[i] === "," || SKIP.has(w[i]) || COUNT.test(w[i])) continue;
    if (BUY.test(w[i])) { want = "buy"; continue; }
    if (SELL.test(w[i])) { want = "sell"; continue; }
    if (now?.set) close();
    now ??= { name: [], buy: null, sell: null, pieces: null, set: false };
    now.name.push(w[i][0].toUpperCase() + w[i].slice(1));
  }
  close();
  return { items, money: [] };
}

/** True when the phone's own reader used up every number in the sentence, so there is nothing left for the AI to find. */
export function readFully(text: string, said: Said): boolean {
  if (!said.items.length || said.items.some((i) => !i.buy || !i.sell) || /peti|box|dabb|case|carton|dena|lena|udhaar|udhar|baaki|nahi|पेटी|डब्ब|बॉक्स|देना|लेना|उधार|बाकी|नहीं|आधा|पाव/i.test(text)) return false;
  const w = words(text);
  let numbers = 0;
  for (let i = 0; i < w.length; i++) { const n = readNumber(w, i); if (n) { numbers++; i += n.used - 1; } else if (/^\d/.test(w[i])) numbers++; }
  return numbers === said.items.reduce((n, i) => n + 2 + (i.pieces ? 1 : 0) + (SIZE.test(i.name) ? 1 : 0), 0);
}

const COLOURS = ["#1f5fd0", "#f6b80c", "#e2672a", "#c9334a", "#2d7a5f", "#7a4bb0", "#b4552b", "#3a6ea5"];
const HI = /[\u0900-\u097F]/;
const asProduct = (d: DraftItem, i: number): Product => ({
  id: d.id, name: d.name, price: d.sell ?? undefined, packSize: d.pack ?? undefined, color: COLOURS[i % COLOURS.length],
  aliases: [...new Set([d.name.replace(SIZE, "").trim(), d.hindi ?? ""].filter((x) => x && x !== d.name))],
  shape: /oil|tel|तेल|bottle|sharbat|juice|cola/i.test(d.name) ? "bottle" : /soap|sabun|biscuit|paste|साबुन|agarbatti|match/i.test(d.name) ? "box" : "pouch",
});
const sizeOf = (name: string) => normalise(name.match(SIZE)?.[0] ?? "").replace(/\s/g, "");

/** Adds what was heard. Saying an item again fills or corrects it; a different size is a different item. */
export function addSaid(draft: Draft, said: Said, id: () => string = () => crypto.randomUUID()): Draft {
  const items = [...draft.items];
  for (const s of said.items) {
    const rows = items.map(asProduct).filter((p) => !sizeOf(s.name) || !sizeOf(p.name) || sizeOf(p.name) === sizeOf(s.name));
    const same = matchProduct(s.name, rows).product;
    const at = items.findIndex((i) => i.id === same?.id);
    const next = { buy: s.buy ?? null, sell: s.sell ?? null, pieces: s.pieces ?? null, pack: s.pack ?? null, from: s.from ?? null };
    if (at >= 0) items[at] = { ...items[at], ...Object.fromEntries(Object.entries(next).filter(([, v]) => v !== null)) };
    else if (items.length < 300) items.push({ id: id(), name: s.name.slice(0, 60), hindi: s.hindi && HI.test(s.hindi) ? s.hindi.slice(0, 60) : null, ...next });
  }
  const money = [...draft.money];
  for (const m of said.money) { const at = money.findIndex((x) => x.side === m.side && normalise(x.who) === normalise(m.who)); if (at >= 0) money[at] = m; else money.push(m); }
  return { ...draft, items, money, moneyAsked: draft.moneyAsked || said.money.length > 0 };
}

/** An old bill gives names, buying rates and the supplier. Rates for a whole case are left blank. */
export const fromBill = (bill: Bill): Said => ({ money: [], items: bill.lines.map((l) => ({ name: l.text.trim(), buy: l.unit === "case" ? null : l.rate, from: bill.supplier })) });

export type Field = "buy" | "sell" | "pieces";
export type Ask = { kind: "name" | "items" | "money" | "open" } | { kind: "field"; id: string; field: Field };
export function nextAsk(d: Draft): Ask {
  if (!d.name) return { kind: "name" };
  if (!d.items.length) return { kind: "items" };
  for (const i of d.items) for (const field of ["sell", "buy", "pieces"] as const) if (i[field] === null && !d.skipped.includes(`${i.id}:${field}`)) return { kind: "field", id: i.id, field };
  return { kind: d.moneyAsked ? "open" : "money" };
}
export function askLine(a: Ask, d: Draft): Line {
  if (a.kind === "name") return { hi: "आपकी दुकान का नाम क्या है?", show: "Aapki dukaan ka naam kya hai?" };
  if (a.kind === "items") return { hi: "अब सामान बोलिए। जैसे, सर्फ़ एक किलो, खरीद एक सौ बीस, बिक्री एक सौ चालीस, बीस पैकेट।", show: "Ab saamaan boliye. Jaise: Surf 1 kilo, khareed 120, bikri 140, 20 packet." };
  if (a.kind === "money") return { hi: "किसी सप्लायर को देना है, या किसी ग्राहक से लेना है? नाम और रुपये बोलिए, नहीं तो नहीं बोलिए।", show: "Kisi supplier ko dena hai, ya kisi grahak se lena hai? Naam aur rupaye boliye, nahi toh nahi boliye." };
  if (a.kind === "open") return { hi: T`${d.items.length} सामान तैयार हैं। दुकान खोल दूं?`, show: `${d.items.length} saamaan taiyar hain. Dukaan khol doon?` };
  if (a.kind !== "field") throw new Error("unknown question");
  const i = d.items.find((x) => x.id === a.id)!;
  const hi = N(i.hindi ?? i.name, i.name);
  if (a.field === "sell") return { hi: T`${hi} कितने में बेचते हैं?`, show: `${i.name} kitne mein bechte hain?` };
  if (a.field === "buy") return { hi: T`${hi} कितने में खरीदते हैं?`, show: `${i.name} kitne mein khareedte hain?` };
  return { hi: T`${hi} के कितने पैकेट रखे हैं?`, show: `${i.name} ke kitne packet rakhe hain?` };
}

/** A short reply with one number answers the question just asked. A longer sentence is new information. */
export function plainNumber(text: string): number | null {
  const w = words(text).filter((x) => x !== "," && !SKIP.has(x) && !COUNT.test(x) && !BUY.test(x) && !SELL.test(x));
  const n = w.length ? readNumber(w, 0) : null;
  return n && n.used === w.length ? n.value : null;
}
export const dontKnow = (text: string) => text.trim().split(/\s+/).length <= 5 && /(pata nahi|nahi pata|maloom nahi|chhodo|chodo|skip|baad mein|aage|don'?t know|पता नहीं|नहीं पता|मालूम नहीं|छोड़ो|बाद में|आगे)/i.test(text);
export const shopName = (text: string) => text.replace(/[।.!?,]/g, " ").replace(/(^|\s)(meri|mera|hamari|humari|apni|dukaan|dukan|shop|ka|ki|naam|name|is|my|the|hai|मेरी|मेरा|हमारी|अपनी|दुकान|का|की|नाम|है)(?=\s|$)/gi, " ").replace(/(^|\s)(ka|naam|hai|का|नाम|है)(?=\s|$)/gi, " ").replace(/\s+/g, " ").trim().slice(0, 60);

/** Turns the draft into the shop's own book. Goods already on the shelf are not counted as a delivery. */
export function makeBook(d: Draft, old: Book | null, now = new Date(), id: () => string = () => crypto.randomUUID()): Book {
  const at = now.toISOString();
  const before = old?.own ? old : null;
  const had = before?.own!.products ?? [];
  const idFor = new Map<string, string>();
  const products = [...had];
  d.items.forEach((item, i) => {
    const same = had.filter((p) => sizeOf(p.name) === sizeOf(item.name));
    const twin = matchProduct(item.name, same).product;
    idFor.set(item.id, twin?.id ?? item.id);
    const fresh = asProduct(item, had.length + i);
    if (twin) { const k = products.findIndex((p) => p.id === twin.id); products[k] = { ...twin, price: item.sell ?? twin.price, packSize: item.pack ?? twin.packSize }; } else products.push(fresh);
  });
  const prices = { ...before?.prices };
  for (const i of d.items) if (i.sell !== null) delete prices[idFor.get(i.id)!];
  const sources = [...new Set(d.items.filter((i) => i.buy !== null).map((i) => i.from))];
  const opening = (supplier: string, agreed: number, items: Delivery["items"]): Delivery => ({ id: id(), at, supplier, billNumber: null, billDate: null, billTotal: null, agreed, due: null, items, issues: [], photo: null, opening: true });
  const deliveries = [
    ...sources.map((s) => opening(s ?? TOLD, 0, d.items.filter((i) => i.from === s && i.buy !== null).map((i) => ({ productId: idFor.get(i.id)!, item: products.find((p) => p.id === idFor.get(i.id))!.name, pieces: 0, rate: i.buy })))),
    ...d.money.filter((m) => m.side === "supplier").map((m) => opening(m.who, m.amount, [])),
  ];
  const counted = d.items.filter((i) => i.pieces !== null).map((i) => ({ productId: idFor.get(i.id)!, pieces: i.pieces!, at }));
  return {
    ...(before ?? { payments: [], finished: [], sales: [], cash: [], closed: [], expiry: [], runs: [] }),
    own: { name: d.name, products, since: before?.own!.since ?? at }, prices,
    deliveries: [...deliveries, ...(before?.deliveries ?? [])],
    shelf: [...(before?.shelf ?? []).filter((s) => !counted.some((c) => c.productId === s.productId)), ...counted],
    credits: [...(before?.credits ?? []), ...d.money.filter((m) => m.side === "customer").map((m) => ({ id: id(), at, customer: m.who, amount: m.amount, saleId: null }))],
  };
}

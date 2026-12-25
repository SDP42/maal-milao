import type { Shop } from "@/lib/agent/tools";
import { D, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { daysTo } from "./brief";
import type { Pack } from "./care";
import { sellsBy } from "./expiry";
import { stock } from "./till";

/** What one packet says, exactly as printed. AI only copies it. The date is worked out here. */
export interface Label { name: string | null; net: string | null; mrp: number | null; expiry: string | null; made: string | null; /** "Best before six months from packaging". */ within: string | null }

/** The saved reading of our own made-up packet, for when live AI cannot be reached. */
export const SAMPLE_PACKET: Label = { name: "PARLE-G", net: "80 g", mrp: 10, expiry: null, made: "30/06/26", within: "BEST BEFORE SIX MONTHS FROM PACKAGING" };

const MONTH = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const NAMES = "(JAN(?:UARY)?|FEB(?:RUARY)?|MAR(?:CH)?|APR(?:IL)?|MAY|JUNE?|JULY?|AUG(?:UST)?|SEPT?(?:EMBER)?|OCT(?:OBER)?|NOV(?:EMBER)?|DEC(?:EMBER)?)";
const YEAR = "(\\d{4}|\\d{2})";
const day = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return y >= 2020 && y <= 2045 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null; };
const year = (text: string) => (text.length === 2 ? 2000 : 0) + Number(text);
const month = (name: string) => MONTH.indexOf(name.slice(0, 3)) + 1;

/**
 * Indian packets print the day first: "30/06/26", "30 JUN 2026", "JUN 26", "06/2026".
 * With only a month, `end` picks its last day for an expiry and its first day for a packing date, so the answer is never too late.
 */
export function printedDate(text: string | null, end = true): string | null {
  if (!text) return null;
  const s = text.toUpperCase().replace(/(\d)([A-Z])/g, "$1 $2").replace(/([A-Z])(\d)/g, "$1 $2").replace(/[^A-Z0-9]+/g, " ").trim();
  const whole = (y: number, m: number) => day(y, m, end ? new Date(Date.UTC(y, m, 0)).getUTCDate() : 1);
  const find = (r: string) => new RegExp(`\\b${r}\\b`).exec(s);
  let m = find("(\\d{4}) (\\d{1,2}) (\\d{1,2})");
  if (m) return day(+m[1], +m[2], +m[3]);
  m = find(`(\\d{1,2}) (\\d{1,2}) ${YEAR}`) ?? find("(\\d{2})(\\d{2})(\\d{4}|\\d{2})");
  if (m) return day(year(m[3]), +m[2], +m[1]);
  m = find(`(\\d{1,2}) ${NAMES} ${YEAR}`);
  if (m) return day(year(m[3]), month(m[2]), +m[1]);
  m = find(`${NAMES} (\\d{1,2}) (\\d{4})`);
  if (m) return day(+m[3], month(m[1]), +m[2]);
  m = find(`${NAMES} ${YEAR}`);
  if (m) return whole(year(m[2]), month(m[1]));
  m = find(`(\\d{1,2}) ${YEAR}`);
  return m && +m[1] >= 1 && +m[1] <= 12 ? whole(year(m[2]), +m[1]) : null;
}

const WORDS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10, ELEVEN: 11, TWELVE: 12, FIFTEEN: 15, EIGHTEEN: 18, "TWENTY FOUR": 24, "THIRTY SIX": 36 };
/** "SIX MONTHS", "180 DAYS", "1 YEAR". */
export function spanIn(text: string | null): { months: number } | { days: number } | null {
  const m = new RegExp(`(?:^|[^A-Z0-9.])(\\d{1,3}|${Object.keys(WORDS).reverse().join("|")})\\s*(?:\\(\\s*\\w+\\s*\\)\\s*)?(MONTH|MTH|DAY|WEEK|YEAR|YR)S?\\b`).exec((text ?? "").toUpperCase().replace(/[-\s]+/g, " "));
  if (!m) return null;
  const n = WORDS[m[1]] ?? Number(m[1]);
  if (!n) return null;
  return m[2] === "DAY" ? { days: n } : m[2] === "WEEK" ? { days: n * 7 } : { months: m[2].startsWith("Y") ? n * 12 : n };
}

/** The day a packet is good until, or null when the print does not settle it. Then the owner is asked. */
export function goodUntil(l: Label): { date: string; /** Counted from the packing date, because no expiry was printed. */ worked: boolean } | null {
  const made = printedDate(l.made, false);
  const printed = printedDate(l.expiry);
  if (printed) return made && printed <= made ? null : { date: printed, worked: false };
  const span = spanIn(l.within) ?? spanIn(l.expiry);
  if (!made || !span) return null;
  const [y, m, d] = made.split("-").map(Number);
  if ("days" in span) return { date: new Date(Date.UTC(y, m - 1, d + span.days)).toISOString().slice(0, 10), worked: true };
  const last = new Date(Date.UTC(y, m - 1 + span.months + 1, 0)).getUTCDate();
  return { date: new Date(Date.UTC(y, m - 1 + span.months, Math.min(d, last))).toISOString().slice(0, 10), worked: true };
}

/** "80 g", "1 KG" or "500 ml" as grams or millilitres. Null when two different sizes are printed. */
export function netOf(text: string | null): number | null {
  const all = [...(text ?? "").toUpperCase().split("=").at(-1)!.matchAll(/(\d+(?:\.\d+)?)\s*(KGS?|KILOS?|GMS?|GRAMS?|G|LTRS?|LITRES?|LITERS?|L|ML)\b/g)].map((m) => Number(m[1]) * (/^(K|L)/.test(m[2]) ? 1000 : 1));
  return all.length && all.every((n) => n > 0 && n === all[0]) ? all[0] : null;
}

/** One packet checked for its item on this delivery. */
export interface Seen { label: Label; date: string | null; /** Set when the owner typed or corrected the date. */ told?: boolean }
export interface PacketCheck {
  date: string | null; days: number | null; worked: boolean;
  /** Pieces that came now. */
  came: number;
  /** Already on the shelf, and sold before these. */
  before: number;
  /** What sells by that day. Null when the shop's sales are not known. */
  sells: number | null;
  /** New pieces that will not sell by then. */
  left: number | null;
  net: number | null; mrp: number | null;
  /** The shop's price or this bill's rate is above the printed MRP. */
  over: "price" | "rate" | null;
  /** The packet got smaller, or dearer for each gram, since the last one. */
  shrunk: { from: Pack; dearer: number } | null;
}

type Goods = Pick<Shop, "book" | "products" | "model" | "now">;
/** Would these pieces sell before the printed date? Older stock is taken to sell first, unless its date is known to be later. */
export function checkPacket(shop: Goods, line: { productId: string | null; came: number; rate: number | null }, seen: Seen): PacketCheck {
  const { label, date } = seen;
  const id = line.productId;
  const product = shop.products.find((p) => p.id === id);
  const days = date ? daysTo(date, shop.now) : null;
  const shelf = Math.max(0, stock(shop.book, shop.products).find((s) => s.productId === id)?.pieces ?? 0);
  const later = (shop.book.expiry ?? []).filter((e) => e.productId === id && !!date && e.date > date).reduce((n, e) => n + (e.pieces ?? shelf), 0);
  const before = Math.max(0, shelf - later);
  const sells = id && days !== null ? sellsBy(shop.model, id, days) : null;
  const left = days === null ? null : days < 0 ? line.came : sells === null ? null : Math.min(line.came, Math.max(0, Math.round(before + line.came - Math.max(sells, before))));
  const net = netOf(label.net), mrp = label.mrp;
  const from = (shop.book.packs ?? []).filter((p) => p.productId === id).at(-1);
  const dearer = from && net && mrp ? Math.round(((mrp / net) / (from.mrp / from.grams) - 1) * 1000) / 10 : 0;
  return {
    date, days, worked: !seen.told && !!goodUntil(label)?.worked, came: line.came, before, sells: sells === null ? null : Math.round(sells), left, net, mrp,
    over: mrp === null ? null : product?.price && product.price > mrp ? "price" : line.rate !== null && line.rate > mrp ? "rate" : null,
    shrunk: from && dearer > 0 ? { from, dearer } : null,
  };
}

/** What is said about the packet. It ends with a question only when something should go back. */
export function packetLine(c: PacketCheck, hi: string, name: string): Line {
  if (!c.date || c.days === null) return { hi: T`${hi} की तारीख साफ़ नहीं दिखी। ख़ुद लिख दीजिए।`, show: `${name} ki tareekh saaf nahi dikhi. Khud likh dijiye.` };
  const on = D(c.date);
  const shown = new Date(`${c.date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
  if (c.days < 0) return { hi: T`रुकिए। ${hi} की तारीख ${on} को निकल चुकी है। ${c.came} वापस कर दें?`, show: `Rukiye. ${name} ki tareekh ${shown} ko nikal chuki hai. ${c.came} wapas kar dein?` };
  if (c.left === null) return { hi: T`${hi} ${on} तक है, ${c.days} दिन। इसकी बिक्री लिखी नहीं है, इसलिए आप देख लीजिए।`, show: `${name} ${shown} tak hai, ${c.days} din. Iski bikri likhi nahi hai, isliye aap dekh lijiye.` };
  if (!c.left) return { hi: T`${hi} ${on} तक है। तब तक बिक जाएगा।`, show: `${name} ${shown} tak hai. Tab tak bik jayega.` };
  const why = c.before ? { hi: T`${c.before} पहले से रखे हैं और तब तक करीब ${c.sells} बिकेंगे।`, show: `${c.before} pehle se rakhe hain aur tab tak lagbhag ${c.sells} bikenge.` } : { hi: T`तब तक करीब ${c.sells} बिकेंगे।`, show: `Tab tak lagbhag ${c.sells} bikenge.` };
  return { hi: T`रुकिए। ${hi} ${on} तक है। ${why.hi} नए में से ${c.left} वापस कर दें?`, show: `Rukiye. ${name} ${shown} tak hai. ${why.show} Naye mein se ${c.left} wapas kar dein?` };
}

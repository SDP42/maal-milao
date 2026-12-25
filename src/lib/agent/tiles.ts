import { parseCount, words } from "@/lib/engine/count";
import { closeness, matchProduct, roman } from "@/lib/engine/match";
import { readNumber } from "@/lib/engine/numbers";
import type { Product } from "@/lib/engine/types";
import type { Pay } from "@/lib/shop/book";
import { toDate } from "@/lib/shop/expiry";
import type { Line } from "@/lib/speech/lines";

/** What an owner says while one tile is open. All of it is read on the phone by fixed rules, so it is quick and uses no model. */

export const NOTES = [500, 200, 100, 50, 20, 10] as const;
export type Note = (typeof NOTES)[number];
export interface CashSaid { notes: Partial<Record<Note, number>>; coins: number | null; opening: number | null }
const COIN = /^(sikk[ae]|sikko|coins?|chillar|khulla|khulle|सिक्के|सिक्का|सिक्कों|चिल्लर|खुल्ले|खुल्ला)$/;
const MORNING = /^(subah|savere|morning|opening|सुबह|सवेरे)$/;
const OF = /^(ke|ka|ki|of|wale|wala|के|का|की|वाले|वाला)$/;
const NOTE = /^(notes?|नोट|नोट्स)$/;
const NO = /^(nahi|nahin|no|नहीं)$/;
const isNote = (n: number): n is Note => (NOTES as readonly number[]).includes(n);

/** "500 ke 4, 200 ke teen, sikke 35, subah 1000 the" and "4 note 500 ke". */
export function cashIn(text: string): CashSaid {
  const all = words(text);
  const nums: { n: number; before: string[] }[] = [];
  let gap: string[] = [];
  for (let i = 0; i < all.length;) { const x = readNumber(all, i); if (x) { nums.push({ n: x.value, before: gap }); gap = []; i += x.used; } else gap.push(all[i++]); }
  const tail = gap;
  const out: CashSaid = { notes: {}, coins: null, opening: null };
  const whole = (n: number) => Number.isInteger(n) && n <= 10_000;
  let last: Note | null = null;
  for (let i = 0; i < nums.length; i++) {
    const { n, before } = nums[i];
    const next = nums[i + 1];
    const after = next?.before ?? tail;
    if (last !== null && before.some((w) => NO.test(w)) && !after.some((w) => OF.test(w)) && whole(n)) { out.notes[last] = n; continue; }
    if (before.some((w) => MORNING.test(w))) { out.opening = n; last = null; continue; }
    // "35 ke sikke" belongs to this number. "200 ke 3, sikke 35" does not reach here for the 3.
    const own = after.slice(0, after.includes(",") ? after.indexOf(",") : undefined);
    if (before.some((w) => COIN.test(w)) || own.some((w) => COIN.test(w)) && (!next || own.length > 1)) { out.coins = n; last = null; continue; }
    if (next && whole(n) && isNote(next.n) && after.some((w) => NOTE.test(w)) && !after.some((w) => OF.test(w))) { out.notes[next.n] = n; last = next.n; i++; continue; }
    if (next && isNote(n) && whole(next.n) && !after.some((w) => MORNING.test(w) || COIN.test(w)) && after.length <= 4) { out.notes[n] = next.n; last = n; i++; }
  }
  return out;
}

export const isDone = (text: string) => text.trim().split(/\s+/).length <= 7 && /(^|\s)(likh do|likho|likh lo|save|ho gaya|ho gaye|bas|done|band kar do|band karo|jama karo|लिख दो|लिखो|हो गया|हो गए|बस|बंद कर दो|बंद करो)(?=$|[\s,.।!])/i.test(text);
export const isDrop = (text: string) => /(^|\s)(hatao|hata do|nikalo|nikaal do|remove|delete|हटाओ|हटा दो|निकालो|निकाल दो)(?=$|[\s,.।!])/i.test(text);
export const isRead = (text: string) => /(sunao|suna do|padho|padh do|batao|read|सुनाओ|सुना दो|पढ़ो|बताओ)/i.test(text);
export const isSend = (text: string) => /whats ?app|व्हाट्सएप|वॉट्सएप|व्हाट्सऐप|वाट्सऐप|वॉट्सऐप/i.test(text);
/** Someone else's names, matched loosely because speech spells them many ways. */
export const nameIn = (text: string, names: string[], least = 0.82): string | null => names.map((n) => ({ n, s: Math.max(0, ...text.split(/[\s,?।.!]+/).filter((w) => w.length > 2).flatMap((w) => n.split(" ").filter((x) => x.length > 2).map((x) => Math.max(closeness(w, x), closeness(roman(w), x))))) })).filter((x) => x.s >= least).sort((a, b) => b.s - a.s)[0]?.n ?? null;

const PAY: [Pay, RegExp][] = [["upi", /upi|gpay|phonepe|paytm|यूपीआई|यू पी आई/i], ["khata", /udhaa?r|khaa?t[ae]|उधार|खात[ेा]/i], ["cash", /cash|nakad|nagad|कैश|नकद|नगद/i]];
export const payIn = (text: string): Pay | null => PAY.find(([, r]) => r.test(text))?.[0] ?? null;
const EXTRA = /(^|[\s,])(upi|gpay|phonepe|paytm|cash|nakad|nagad|udhaa?r|khaa?t[ae]|mein|me|par|se|karo|kar do|kardo|likho|likh do|rakho|add|jodo|daalo|dalo|यूपीआई|कैश|नकद|उधार|खाते|खाता|में|से|पर|करो|कर दो|लिखो|लिख दो|रखो|जोड़ो|डालो)(?=$|[\s,.।!])/gi;
const bare = (text: string) => { let t = text; for (let i = 0; i < 3; i++) t = t.replace(EXTRA, "$1 "); return t; };

/** Items with a number, "do Maggi aur ek Surf". Boxes are left out, because a box is not one piece. */
export function piecesIn(text: string, products: Product[]): { p: Product; n: number }[] {
  return parseCount(bare(text)).flatMap((l) => { const p = l.quantity !== null && (l.unit === "piece" || l.unit === "unknown") && Number.isInteger(l.quantity) ? matchProduct(l.spoken, products).product : null; return p ? [{ p, n: l.quantity! }] : []; });
}
export const itemIn = (text: string, products: Product[]): Product | null => text.split(/[\s,?।.!]+/).filter((w) => w.length > 2).map((w) => matchProduct(w, products).product).find(Boolean) ?? null;
/** "Suresh ke naam" also works for someone who is not in the khata yet. */
export function buyerIn(text: string, known: string[]): string | null {
  const old = nameIn(text, known);
  if (old) return old;
  const m = /([\p{L}\p{M}]{3,30})\s+(?:ke naam|ke khaa?te|ka udhaa?r|ko udhaa?r|के नाम|के खाते|का उधार|को उधार)/iu.exec(text);
  return m ? m[1][0].toUpperCase() + m[1].slice(1) : null;
}

const MONTHS = ["january jan janvari जनवरी", "february feb farvari फरवरी फ़रवरी", "march mar मार्च", "april apr aprail अप्रैल", "may mai मई", "june jun जून", "july jul julai जुलाई", "august aug agast अगस्त", "september sep sept सितंबर सितम्बर", "october oct aktubar अक्टूबर अक्तूबर", "november nov navambar नवंबर नवम्बर", "december dec disambar दिसंबर दिसम्बर"].map((x) => new Set(x.split(" ")));
/** "12 March 2027", "March 2027" (its last day), "12/3/27". With no year, the next such date is meant. */
export function dateIn(text: string, now: Date): string | null {
  const today = new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const two = (n: number) => String(n).padStart(2, "0");
  const slash = /(\d{1,2})\s?[/.-]\s?(\d{1,2})\s?[/.-]\s?(\d{4}|\d{2})(?!\d)/.exec(text);
  if (slash) return toDate(`${slash[3].length === 2 ? `20${slash[3]}` : slash[3]}-${two(+slash[2])}-${two(+slash[1])}`);
  const all = words(text);
  const at = all.findIndex((w) => MONTHS.some((m) => m.has(w)));
  if (at < 0) return null;
  const month = MONTHS.findIndex((m) => m.has(all[at])) + 1;
  const back = at > 0 ? readNumber(all, at - 1) : null;
  let day = back && back.value >= 1 && back.value <= 31 ? back.value : null;
  const ahead = readNumber(all, at + 1);
  let year = ahead && ahead.value >= 2020 && ahead.value < 2100 ? ahead.value : null;
  const unit = ahead ? all[at + 1 + ahead.used] : undefined;
  if (!year && !day && ahead && ahead.value <= 31 && ahead.value >= 1 && !(unit && PACK.test(unit))) day = ahead.value;
  const make = (y: number) => toDate(day ? `${y}-${two(month)}-${two(day)}` : `${y}-${two(month)}`);
  if (year) return make(year);
  year = Number(today.slice(0, 4));
  const d = make(year);
  return d && d >= today ? d : make(year + 1);
}
const PACK = /^(packets?|packs?|pieces?|pcs|nag|पैकेट|पीस|नग)$/;
export function packetsIn(text: string): number | null {
  const all = words(text);
  for (let i = 0; i < all.length; i++) { const n = readNumber(all, i); if (n) { if (PACK.test(all[i + n.used] ?? "") && Number.isInteger(n.value) && n.value > 0) return n.value; i += n.used - 1; } }
  return null;
}

const line = (hi: string, show: string): Line => ({ hi, show });
/** What each open tile understands: chips to tap, and the sentence read out for "kya bol sakta hoon". */
export const TILE: Record<string, { try: string[]; help: Line }> = {
  sales: { try: ["Do Maggi aur ek Surf", "UPI", "Likh do"], help: line("सामान और गिनती बोलिए। फिर कैश, यूपीआई या उधार। आख़िर में, लिख दो।", "Saamaan aur ginti boliye. Phir cash, UPI ya udhaar. Aakhir mein, likh do.") },
  cash: { try: ["500 ke 4, 200 ke 3, sikke 35", "Subah 1000 the", "Ek ek karke poochho", "Likh do"], help: line("बोलिए, पांच सौ के चार, दो सौ के तीन। या बोलिए, एक एक करके पूछो।", "Boliye, 500 ke 4, 200 ke 3. Ya boliye, ek ek karke poochho.") },
  khata: { try: ["Ramesh ne 100 diye", "Ramesh ko 50 udhaar", "Ramesh ko WhatsApp karo"], help: line("नाम और रकम बोलिए। जैसे, रमेश ने सौ दिए।", "Naam aur rakam boliye. Jaise, Ramesh ne 100 diye.") },
  stock: { try: ["Surf 18 hai", "Maggi dikhao", "Stock ginwao"], help: line("सामान और शेल्फ की गिनती बोलिए। या बोलिए, मैगी दिखाओ।", "Saamaan aur shelf ki ginti boliye. Ya boliye, Maggi dikhao.") },
  dues: { try: ["Shree Traders ko paise de diye", "Pehle kise doon?"], help: line("बोलिए, इस सप्लायर को पैसे दे दिए।", "Boliye, is supplier ko paise de diye.") },
  orders: { try: ["Surf 24 karo", "Maggi hatao", "Order sunao", "WhatsApp par bhejo"], help: line("गिनती बदलने के लिए सामान और नंबर बोलिए। फिर, व्हाट्सएप पर भेजो, या फ़ोन लगाओ।", "Ginti badalne ke liye saamaan aur number boliye. Phir, WhatsApp par bhejo, ya phone lagao.") },
  customers: { try: ["Baatein sunao", "QR dikhao"], help: line("बोलिए, बातें सुनाओ, या क्यूआर दिखाओ।", "Boliye, baatein sunao, ya QR dikhao.") },
  helper: { try: ["Ginti sunao", "Ginti kholo"], help: line("बोलिए, गिनती सुनाओ, या गिनती खोलो।", "Boliye, ginti sunao, ya ginti kholo.") },
  profit: { try: ["Maggi ka daam 16 karo", "Maggi ka daam 16 karun toh?"], help: line("सामान और नया दाम बोलिए।", "Saamaan aur naya daam boliye.") },
  expiry: { try: ["Maggi 12 March, 10 packet", "Expiry sunao", "Parle-G hatao"], help: line("सामान, तारीख और कितने पैकेट, यह बोलिए।", "Saamaan, tareekh aur kitne packet, yeh boliye.") },
  requests: { try: ["Order sunao", "Cash mein de diya", "Order hatao"], help: line("बोलिए, ऑर्डर सुनाओ। सामान दे दें तो बोलिए, कैश में दे दिया।", "Boliye, order sunao. Saamaan de dein toh boliye, cash mein de diya.") },
  report: { try: ["Hisaab sunao", "WhatsApp par bhejo", "Dukaan band karo"], help: line("बोलिए, हिसाब सुनाओ, या व्हाट्सएप पर भेजो।", "Boliye, hisaab sunao, ya WhatsApp par bhejo.") },
  jobs: { try: ["Dukaan band karo", "Order taiyar karo"], help: line("काम का नाम बोलिए। जैसे, दुकान बंद करो।", "Kaam ka naam boliye. Jaise, dukaan band karo.") },
  call: { try: ["Kehna hai, kal 10 baje aaiye", "Rehearsal sunao"], help: line("बोलिए, कहना है, और फिर अपनी बात।", "Boliye, kehna hai, aur phir apni baat.") },
};
TILE.suppliers = TILE.dues;

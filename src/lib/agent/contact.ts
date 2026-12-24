import { closeness, normalise } from "@/lib/engine/match";
import { readNumber, toLatinDigits } from "@/lib/engine/numbers";
import { D, J, T } from "@/lib/i18n/say";
import { payFirst } from "@/lib/shop/ahead";
import { change, suppliersOf, type Book, type Talk } from "@/lib/shop/book";
import { away, canClaim, openClaims } from "@/lib/shop/care";
import { addDays, between } from "@/lib/shop/events";
import { margins } from "@/lib/shop/profit";
import { dayOf } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import { lateAccounts, orderBySupplier } from "./jobs";
import { hindiName, type Shop } from "./tools";

/**
 * Munshi talking to someone outside the shop: what to ask, how the reply is read, and what she may say.
 * She never agrees to a price or a payment. She asks, repeats back and tells the owner.
 */
export const KINDS = ["order", "claim", "ready", "remind", "when", "quote", "rate", "time", "back"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND: Record<Kind, string> = { order: "Order dena", claim: "Claim maangna", ready: "Order taiyar hai, batana", remind: "Udhaar yaad dilana", when: "Delivery kab, poochhna", quote: "Rate poochhna", rate: "Rate kam karwana", time: "Payment ka time maangna", back: "Purane grahak ko bulana" };
type Need = "yes" | "when" | "amount";
/** What each talk has to find out. */
export const NEED: Record<Kind, Need[]> = { order: ["yes", "when"], claim: ["yes", "when"], ready: ["when"], remind: ["when"], when: ["when"], quote: ["amount"], rate: ["amount"], time: ["when"], back: ["yes"] };

export interface Mission { id: string; kind: Kind; to: string; side: "supplier" | "customer"; about: string; ask: Line; /** A rate to compare a spoken one with. */ near: number | null; productId: string | null; claimIds: string[]; picked: boolean; /** Why a real call should not be made now. */ hold: string | null }
export type Result = "yes" | "no" | "later" | "unclear" | "stop";
export const RESULT: Record<Result, string> = { yes: "Jawab mil gaya", no: "Mana kiya", later: "Baad mein", unclear: "Aap khud baat kijiye", stop: "Phone nahi chahte" };

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const plain = (hi: string, show: string): Line => ({ hi, show });
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" });
const same = (a: string, b: string) => normalise(a) === normalise(b);
const REMIND_GAP = 3;

/** Everyone worth contacting now, worked out from the book. */
export function missions(shop: Shop): Mission[] {
  const { book, products, now } = shop;
  const today = dayOf(now);
  const hour = Number(new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(11, 13));
  const out: Mission[] = [];
  const put = (kind: Kind, to: string, about: string, ask: Line, more: Partial<Mission> = {}) => {
    const side = kind === "ready" || kind === "remind" || kind === "back" ? "customer" : "supplier";
    const mine = (book.talks ?? []).filter((x) => same(x.to, to));
    if (side === "customer" && mine.some((x) => x.result === "stop")) return;
    const lately = kind === "remind" && mine.some((x) => x.kind === kind && between(dayOf(x.at), today) < REMIND_GAP);
    const hold = side === "customer" && (hour < 8 || hour >= 19) ? "Grahak ko subah 8 se shaam 7 ke beech hi phone kijiye." : lately ? "Teen din mein ek baar hi yaad dilaiye." : null;
    out.push({ id: `${kind}-${to}${more.productId ? `-${more.productId}` : ""}`, kind, to, side, about, ask, near: null, productId: null, claimIds: [], picked: kind === "order" || kind === "claim" || kind === "ready" || kind === "remind", hold, ...more });
  };
  const hi = (productId: string, item: string) => { const p = products.find((x) => x.id === productId); return p ? hindiName(p) : item; };

  const orders = shop.model ? orderBySupplier(shop) : [];
  for (const g of orders) if (g.supplier) put("order", g.supplier, g.lines.map((l) => `${l.item}: ${l.pieces}`).join(", "), { hi: T`यह माल चाहिए: ${J(g.lines.map((l) => T`${hi(l.productId, l.item)} ${l.pieces}`))}। भेज देंगे?`, show: `Yeh maal chahiye: ${g.lines.map((l) => `${l.item} ${l.pieces}`).join(", ")}. Bhej denge?` });
  for (const c of [...openClaims(book).filter((x) => x.state === "open"), ...canClaim(shop).map((x) => ({ ...x, id: "" }))]) {
    const name = hi(c.productId, c.item);
    const ask = c.kind === "damage" ? { hi: T`${name} के ${c.pieces} पीस खराब निकले। बदल देंगे?`, show: `${c.item} ke ${c.pieces} piece kharab nikle. Badal denge?` }
      : c.kind === "free" ? { hi: T`${name} के ${c.pieces} फ्री पीस अभी नहीं मिले। भेज देंगे?`, show: `${c.item} ke ${c.pieces} free piece abhi nahi mile. Bhej denge?` }
      : { hi: T`${name} के ${c.pieces} पीस तारीख़ से पहले नहीं बिकेंगे। बदल देंगे?`, show: `${c.item} ke ${c.pieces} piece tareekh se pehle nahi bikenge. Badal denge?` };
    put("claim", c.supplier, `${c.item} × ${c.pieces}`, ask, { productId: c.productId, claimIds: c.id ? [c.id] : [] });
  }
  for (const o of (shop.orders ?? []).filter((x) => !book.closed?.includes(x.id))) put("ready", o.body.name, o.body.lines.map((l) => `${l.item} × ${l.pieces}`).join(", "), plain("आपका ऑर्डर तैयार है। कब लेने आएंगे?", "Aapka order taiyar hai. Kab lene aayenge?"));
  for (const a of lateAccounts(shop)) put("remind", a.customer, rs(a.amount), { hi: T`दुकान पर आपका ${a.amount} रुपये का उधार बाकी है। कब तक दे पाएंगे?`, show: `Dukaan par aapka ${rs(a.amount)} ka udhaar baaki hai. Kab tak de payenge?` });
  const suppliers = suppliersOf(book);
  for (const s of suppliers.slice(0, 5)) put("when", s, "Agli delivery", plain("अगली डिलीवरी कब आएगी?", "Agli delivery kab aayegi?"));
  // One item, asked of every supplier, so their rates can be put side by side.
  const need = orders.flatMap((g) => g.lines)[0];
  if (need && suppliers.length > 1) for (const s of suppliers.slice(0, 4)) put("quote", s, need.item, { hi: T`${hi(need.productId, need.item)} के ${need.pieces} पीस लेने हैं। एक पीस का रेट क्या लगेगा?`, show: `${need.item} ke ${need.pieces} piece lene hain. Ek piece ka rate kya lagega?` }, { near: need.rate, productId: need.productId });
  for (const m of margins(book, products).filter((x) => x.lost > 0).slice(0, 2)) {
    const from = [...book.deliveries].sort((a, b) => b.at.localeCompare(a.at)).find((d) => !d.opening && d.items.some((i) => i.productId === m.productId && i.rate !== null));
    if (from && suppliers.includes(from.supplier)) put("rate", from.supplier, `${m.item}: ${rs(m.before!)} → ${rs(m.cost)}`, { hi: T`${hi(m.productId, m.item)} का रेट ${m.before} से ${m.cost} रुपये हो गया है। कितना कम हो सकता है?`, show: `${m.item} ka rate ${rs(m.before!)} se ${rs(m.cost)} ho gaya hai. Kitna kam ho sakta hai?` }, { near: m.cost, productId: m.productId });
  }
  for (const p of payFirst(shop)) if (p.due) put("time", p.supplier, `${rs(p.amount)}, ${day(p.due)}`, { hi: T`आपके ${p.amount} रुपये ${D(p.due)} को देने हैं। इसे कब तक बढ़ा सकते हैं?`, show: `Aapke ${rs(p.amount)} ${day(p.due)} ko dene hain. Ise kab tak badha sakte hain?` });
  for (const a of away(shop).slice(0, 3)) put("back", a.customer, a.usual ?? "", plain("काफ़ी दिन से आप नहीं आए। कोई सामान निकालकर रख दें?", "Kaafi din se aap nahi aaye. Koi saamaan nikaalkar rakh dein?"));
  return out;
}

/* Hearing a reply */
const has = (r: string) => new RegExp(`(^|\\s)(${r})(?=$|[\\s,.।!?])`, "i");
const NO = has("nahi+n?|nahin|na|no|nope|mushkil|नहीं|नही|ना|मुश्किल");
const YES = has("haa+n?|han|ji|yes|yeah|ok|okay|theek|thik|sahi|bilkul|zaroor|pakka|chalega|bol raha|bol rahi|boliye|denge|dunga|doonga|dungi|doongi|aaunga|aaungi|aayenge|jayega|jayenge|हाँ|हां|हा|जी|ठीक|सही|बिल्कुल|ज़रूर|जरूर|पक्का|चलेगा|बोल रहा|बोल रही|बोलिए|देंगे|दूंगा|दूँगा|दूंगी|आऊंगा|आऊंगी|आएंगे|जाएगा|जाएंगे");
const STOP = /(phone|call|फ़ोन|फोन|कॉल) (mat|na|मत|ना) (kar|कर)|(dobara|दोबारा|phir|फिर) (phone|call|फ़ोन|फोन|कॉल)? ?(mat|मत)|(do ?n.?t|stop) call/i;
const WRONG = /(galat|wrong|ग़लत|गलत|रॉन्ग) ?(number|no\.?|नंबर|नम्बर)/i;
const LATER = /(baad mein|thodi der|बाद में|थोड़ी देर).{0,16}(phone|call|baat|फ़ोन|फोन|कॉल|बात)|busy|gaadi chala|meeting|व्यस्त|बिज़ी|बिजी|गाड़ी चला|call later/i;
const WHO = /(kaun|kon|who|कौन) ?(bol|hai|ho|is|बोल|है|हो)|कौन\s*\?/i;
const WHAT = /(kya kaha|phir se|dobara bol|samjha nahi|kitn|kaun ?sa|kya kya|क्या कहा|फिर से|दोबारा बोल|समझा नहीं|कितन|कौन सा|क्या क्या|repeat|pardon)/i;
const ROBOT = /(robot|machine|computer|recording|रोबोट|मशीन|कंप्यूटर|रिकॉर्डिंग)/i;
const WEEK = ["ravivar|itvaar|itwar|sunday|रविवार|इतवार|संडे", "somvar|somwar|monday|सोमवार|मंडे", "mangalvar|mangal|tuesday|मंगलवार|मंगल", "budhvar|budh|wednesday|बुधवार|बुध", "guruvar|brihaspativar|veervar|thursday|गुरुवार|बृहस्पतिवार|वीरवार", "shukravar|shukrvar|friday|jumma|शुक्रवार|जुम्मा", "shanivar|shaniwar|saturday|शनिवार"].map(has);

const wordsOf = (text: string) => toLatinDigits(text).toLowerCase().replace(/(\d),(?=\d)/g, "$1").replace(/₹|\brs\b\.?/g, " ").replace(/[?!।,]|\.(?!\d)/g, " ").split(/\s+/).filter(Boolean);
const numbersIn = (words: string[]) => { const list: { value: number; next: string; before: string }[] = []; for (let i = 0; i < words.length;) { const n = readNumber(words, i); if (!n) { i++; continue; } list.push({ value: n.value, next: words[i + n.used] ?? "", before: words[i - 1] ?? "" }); i += n.used; } return list; };
const DAYS = /^(din|dino|day|days|दिन|दिनों)$/, WEEKS = /^(hafte|hafta|week|weeks|हफ्ते|हफ़्ते|हफ्ता|हफ़्ता)$/, DATE = /^(tareekh|tarikh|taarikh|tarik|तारीख|तारीख़)$/, CLOCK = /^(baje|बजे|am|pm|ghante|घंटे|minute|मिनट)$/;

/** The day a reply names, such as "kal", "do din mein", "Somvar" or "28 tareekh". */
export function dayIn(text: string, today: string): string | null {
  const words = wordsOf(text); const t = words.join(" ");
  for (const n of numbersIn(words)) {
    if (DAYS.test(n.next) && n.value <= 90) return addDays(today, Math.ceil(n.value));
    if (WEEKS.test(n.next) && n.value <= 8) return addDays(today, Math.ceil(n.value * 7));
    if (DATE.test(n.next) && Number.isInteger(n.value) && n.value >= 1 && n.value <= 31) for (let i = 0; i < 62; i++) { const d = addDays(today, i); if (Number(d.slice(8)) === n.value) return d; }
  }
  const from = new Date(`${today}T00:00:00Z`).getUTCDay();
  const w = WEEK.findIndex((r) => r.test(t));
  if (w >= 0) return addDays(today, ((w - from + 7) % 7) || 7);
  if (has("parso|parson|परसों|परसो|day after tomorrow").test(t)) return addDays(today, 2);
  if (has("kal|tomorrow|कल").test(t)) return addDays(today, 1);
  if (/(agle|next|अगले) (hafte|week|हफ्ते|हफ़्ते)/.test(t)) return addDays(today, 7);
  if (has("aaj|abhi|today|now|tonight|आज|अभी|shaam|शाम|dopahar|दोपहर|evening").test(t) || numbersIn(words).some((n) => CLOCK.test(n.next))) return today;
  return null;
}
const amountIn = (text: string) => { const list = numbersIn(wordsOf(text)).filter((n) => n.value > 0 && ![DAYS, WEEKS, DATE, CLOCK].some((r) => r.test(n.next))); return list.at(-1)?.value ?? null; };

export interface Heard { yes: boolean; no: boolean; by: string | null; amount: number | null; asks: "who" | "what" | "robot" | null; out: "stop" | "wrong" | "later" | null; /** Must be repeated back before it counts. */ doubt: boolean }
export function understand(text: string, today: string): Heard {
  // "Kal nahi, parso": a day followed by "nahi" is the day that does not suit.
  const cut = text.replace(/(^|\s)(aaj|kal|parso|abhi|आज|कल|परसों|अभी)( tak| तक)? (toh? |तो )?(nahi+n?|नहीं)(?=[\s,.।]|$)/gi, " ");
  const by = dayIn(cut, today);
  const no = NO.test(cut), asks = ROBOT.test(text) ? "robot" : WHO.test(text) ? "who" : WHAT.test(text) ? "what" : null;
  return { yes: YES.test(cut) && !no, no, by, amount: amountIn(cut), asks, out: STOP.test(text) ? "stop" : WRONG.test(text) ? "wrong" : LATER.test(text) ? "later" : null, doubt: no && !!by };
}
export const blank = (h: Heard) => !h.yes && !h.no && !h.by && h.amount === null && !h.asks && !h.out;

/* Speaking */
export interface State { /** Customers are asked who they are before anything about money is said. */ known: boolean; yes: boolean; by: string | null; amount: number | null; misses: number; check: { by: string | null; amount: number | null } | null; turns: number }
export interface Move { say: Line; state: State; over: Result | null }
export const begin = (m: Mission): State => ({ known: m.side === "supplier", yes: false, by: null, amount: null, misses: 0, check: null, turns: 0 });
export const shopName = (book: Book) => book.own?.name ?? "Maal Milao Kirana";
const both = (a: Line, b: Line): Line => ({ hi: J([a.hi, b.hi], " "), show: `${a.show} ${b.show}` });
const self = (shop: string): Line => ({ hi: T`नमस्ते, मैं ${shop} की एआई सहायक मुंशी बोल रही हूं।`, show: `Namaste, main ${shop} ki AI sahayak Munshi bol rahi hoon.` });
const isIt = (name: string): Line => ({ hi: T`क्या मेरी बात ${name} जी से हो रही है?`, show: `Kya meri baat ${name} ji se ho rahi hai?` });
export const opening = (m: Mission, shop: string): Line => both(self(shop), m.side === "customer" ? isIt(m.to) : m.ask);

const BYE: Record<Exclude<Result, "yes">, Line> = {
  no: plain("ठीक है, मालिक को बता दूंगी। धन्यवाद।", "Theek hai, maalik ko bata doongi. Dhanyavaad."),
  later: plain("ठीक है, बाद में बात करेंगे। धन्यवाद।", "Theek hai, baad mein baat karenge. Dhanyavaad."),
  unclear: plain("माफ़ कीजिए, मैं समझ नहीं पाई। मालिक खुद बात करेंगे। धन्यवाद।", "Maaf kijiye, main samajh nahi paayi. Maalik khud baat karenge. Dhanyavaad."),
  stop: plain("ठीक है, अब फ़ोन नहीं करेंगे। माफ़ कीजिए।", "Theek hai, ab phone nahi karenge. Maaf kijiye."),
};
const SORRY = plain("माफ़ कीजिए, समझ नहीं आया।", "Maaf kijiye, samajh nahi aaya.");
const ROBOT_SAY = plain("जी, मैं एआई सहायक हूं, इंसान नहीं। दुकान के मालिक की तरफ़ से बोल रही हूं।", "Ji, main AI sahayak hoon, insaan nahi. Dukaan ke maalik ki taraf se bol rahi hoon.");
const WHEN = plain("कब तक?", "Kab tak?");
const RATE = plain("एक पीस का कितना रुपये?", "Ek piece ka kitna rupaye?");
const FINE = plain("ठीक है।", "Theek hai.");

export function respond(m: Mission, old: State, h: Heard, shop: string): Move {
  const s: State = { ...old, turns: old.turns + 1 };
  const end = (over: Result, say?: Line): Move => ({ say: say ?? BYE[over as Exclude<Result, "yes">], state: s, over });
  const go = (say: Line): Move => ({ say, state: s, over: null });
  if (h.out === "stop") return end("stop");
  if (h.out) return end("later");
  // A talk that goes round in circles is handed to the owner.
  if (s.turns > 9) return end("unclear");
  const need = NEED[m.kind];
  const next = () => (!s.known ? isIt(m.to) : need.includes("yes") && !s.yes ? m.ask : need.includes("when") && !s.by ? (s.yes ? WHEN : m.ask) : need.includes("amount") && s.amount === null ? (s.yes ? RATE : m.ask) : null);
  const miss = () => (++s.misses >= 2 ? end("unclear") : go(both(SORRY, next() ?? m.ask)));
  if (h.asks === "robot") return go(both(ROBOT_SAY, next() ?? m.ask));
  if (h.asks === "who") return go(both(self(shop), next() ?? m.ask));

  if (!s.known) {
    if (h.no) return end("later");
    if (h.yes) { s.known = true; s.misses = 0; return go(m.ask); }
    return miss();
  }
  if (s.check) {
    const c = s.check; s.check = null;
    if (h.yes) { s.yes = true; s.by = c.by ?? s.by; s.amount = c.amount ?? s.amount; }
    else if (h.no && !h.by && h.amount === null) return miss();
    else return respond(m, { ...s, turns: old.turns }, h, shop);
  } else {
    const by = need.includes("when") ? h.by : null;
    const amount = need.includes("amount") ? h.amount : null;
    const odd = amount !== null && m.near !== null && (amount < m.near * 0.5 || amount > m.near * 2);
    if ((h.doubt && by) || ((h.doubt || odd) && amount !== null)) {
      s.check = { by, amount };
      return go(by ? { hi: T`यानी ${D(by)}, ठीक है?`, show: `Yaani ${day(by)}, theek hai?` } : { hi: T`यानी एक पीस ${amount} रुपये, ठीक है?`, show: `Yaani ek piece ${rs(amount!)}, theek hai?` });
    }
    if (by || amount !== null) { s.yes = true; s.by = by ?? s.by; s.amount = amount ?? s.amount; }
    else if (h.no) return end("no");
    else if (h.yes && !s.yes) s.yes = true;
    else if (h.asks === "what") return go(m.ask);
    else return miss();
  }
  const more = next();
  if (more) return go(both(FINE, more));
  s.misses = 0;
  if (s.amount !== null) return end("yes", { hi: T`ठीक है, ${s.amount} रुपये। फ़ैसला मालिक करेंगे। धन्यवाद।`, show: `Theek hai, ${rs(s.amount)}. Faisla maalik karenge. Dhanyavaad.` });
  if (s.by) return end("yes", { hi: T`ठीक है, ${D(s.by)}। मालिक को बता दूंगी। धन्यवाद।`, show: `Theek hai, ${day(s.by)}. Maalik ko bata doongi. Dhanyavaad.` });
  return end("yes", plain("बहुत अच्छा, मालिक को बता दूंगी। धन्यवाद।", "Bahut achha, maalik ko bata doongi. Dhanyavaad."));
}

/** Made-up answers for showing how it works. Always marked as a sample on screen. */
export function samples(m: Mission, s: State, nth = 0): string[] {
  if (!s.known) return ["Haan ji, boliye", "Aap kaun bol rahe hain?", "Galat number hai"];
  if (s.check) return ["Haan", "Nahi"];
  if (NEED[m.kind].includes("amount")) { const near = m.near ?? 20; const n = Math.max(1, Math.round(near * (m.kind === "rate" ? 0.97 : 1 - 0.03 * (nth % 3)))); return [`${n} rupaye lag jayega`, "Rate kam nahi ho sakta", "Baad mein phone kijiye"]; }
  if (m.kind === "back") return ["Haan ji, Maggi rakh dijiye", "Abhi nahi chahiye", "Phone mat kariye"];
  if (NEED[m.kind].includes("yes") && !s.yes) return ["Haan, ho jayega", "Kal nahi, parso bhej denge", "Yeh nahi ho payega"];
  return m.kind === "time" ? ["Chaar din aur le lo", "Nahi, time nahi milega", "Aap robot ho kya?"] : m.kind === "remind" ? ["Do din mein de dunga", "Abhi nahi, somvar ko", "Phone mat kariye"] : ["Kal subah", "Kal nahi, parso", "Aap robot ho kya?"];
}

/* Starting by voice */
export interface Wish { kind: Kind | null; to: string | null; all: boolean }
const PHONE = "(phone|call|baat kar|baat karo|bolo|bol do|bata do|batao|pooch|puch|फ़ोन|फोन|कॉल|बात कर|बोल दो|बता दो|पूछ|पूछो)";
const ASKED: [Kind, RegExp][] = [
  ["quote", /(sabse )?(sasta|sabse kam|सस्ता|सबसे कम).{0,24}(rate|bhaav|daam|रेट|भाव|दाम|supplier|सप्लायर)|(rate|bhaav|रेट|भाव) (pata kar|pooch|puch|पता कर|पूछ)|(best|lowest|compare) (rate|price)/i],
  ["rate", /(rate|bhaav|daam|रेट|भाव|दाम) (thoda )?(kam|कम) (kar|कर)|mol ?bhaa?v|मोलभाव|bargain|negotiat/i],
  ["claim", /(maal|saamaan|expiry|kharab|माल|सामान|खराब).{0,20}(badalwa|badal ?wa|wapas kar|बदलवा|वापस कर)|(claim|क्लेम) (maang|kar|laga|मांग|कर|लगा)|(phone|call|फ़ोन|फोन|कॉल).{0,20}(claim|क्लेम)/i],
  ["time", /(payment|paise|paisa|bill|पेमेंट|पैसे|बिल).{0,24}(time|mohlat|waqt|aage badh|टाइम|मोहलत|समय|आगे बढ़)|(time|mohlat|समय|मोहलत) (maang|le lo|मांग)/i],
  ["when", new RegExp(`${PHONE}.{0,40}(delivery|maal|डिलीवरी|माल).{0,16}(kab|कब)|(delivery|maal|डिलीवरी|माल).{0,16}(kab|कब).{0,24}(pooch|puch|phone|call|पूछ|फ़ोन|फोन|कॉल)`, "i")],
  ["remind", new RegExp(`(udhaar|udhar|khata|उधार|खाते).{0,30}(phone|call|baat|फ़ोन|फोन|कॉल|बात)|(phone|call|फ़ोन|फोन|कॉल).{0,30}(udhaar|udhar|उधार)`, "i")],
  ["ready", new RegExp(`order.{0,16}(taiyar|ready).{0,30}${PHONE}|ऑर्डर.{0,16}(तैयार|रेडी).{0,30}${PHONE}|${PHONE}.{0,30}(order|ऑर्डर).{0,10}(taiyar|ready|तैयार)`, "i")],
  ["back", /(purane|jo nahi aa|पुराने|जो नहीं आ).{0,16}(grahak|customer|ग्राहक).{0,20}(phone|call|bula|baat|फ़ोन|फोन|कॉल|बुला|बात)/i],
  ["order", /(phone|call|फ़ोन|फोन|कॉल).{0,40}(order|ऑर्डर)|(order|ऑर्डर).{0,24}(phone|call|likhwa|de do|फ़ोन|फोन|कॉल|लिखवा|दे दो)/i],
];
const DIAL = /(phone|call|फ़ोन|फोन|कॉल) (kar|karo|laga|lagao|milao|कर|करो|लगा|लगाओ|मिलाओ)|(se|से) (baat kar|बात कर)|(ko|को) (phone|call|फ़ोन|फोन|कॉल)/i;
const EVERY = /(^|\s)(sab|sabko|sabhi|saare|sare|everyone|all|सब|सबको|सभी|सारे)(?=$|[\s,.।])/i;

/** "Gupta Agency ko phone karke order do": who, and why. Null when nobody is to be contacted. */
export function contactIn(text: string, shop: Shop): Wish | null {
  if (/\b(kaise|how)\b|कैसे/i.test(text)) return null;
  const kind = ASKED.find(([, r]) => r.test(text))?.[0] ?? null;
  if (!kind && !DIAL.test(text)) return null;
  const { book } = shop;
  const names = [...new Set([...suppliersOf(book), ...(book.credits ?? []).map((c) => c.customer), ...(shop.orders ?? []).map((o) => o.body.name)])];
  const words = text.split(/[\s,?।.!]+/).filter((w) => w.length > 2 && !/^(phone|call|order|baat|kar|karo|karke|munshi|agency|traders|store|supplier)$/i.test(w));
  const to = names.map((n) => ({ n, s: Math.max(0, ...words.flatMap((w) => n.split(" ").filter((p) => p.length > 2 && !/^(agency|traders|store|sons|and)$/i.test(p)).map((p) => closeness(w, p)))) })).filter((x) => x.s >= 0.8).sort((a, b) => b.s - a.s)[0]?.n ?? null;
  return { kind, to, all: EVERY.test(text) };
}
/** The people a wish means. A name with no reason gets the most useful reason first. */
export function choose(list: Mission[], w: Wish | null): string[] {
  if (!w) return list.filter((m) => m.picked).map((m) => m.id);
  const fit = list.filter((m) => (!w.kind || m.kind === w.kind) && (!w.to || w.kind === "quote" || same(m.to, w.to)));
  if (w.kind) return fit.map((m) => m.id);
  if (w.to) return fit.slice(0, 1).map((m) => m.id);
  return fit.filter((m) => m.picked).map((m) => m.id);
}

/** Said when the list opens by voice. Nothing starts before "haan". */
export const offer = (n: number): Line => (n ? { hi: T`${n} फ़ोन करने हैं। शुरू करूं?`, show: `${n} phone karne hain. Shuru karoon?` } : plain("इस काम के लिए अभी कोई नहीं मिला।", "Is kaam ke liye abhi koi nahi mila."));

/* Afterwards */
export interface Told { mission: Mission; state: State; result: Result; words: string }
/** The lowest rate heard, or null when there is nothing to compare or two are equal. */
export function cheapest(list: Told[]): { to: string; amount: number } | null {
  const q = list.filter((x) => x.mission.kind === "quote" && x.result === "yes" && x.state.amount !== null).map((x) => ({ to: x.mission.to, amount: x.state.amount! })).sort((a, b) => a.amount - b.amount);
  return q.length > 1 && q[0].amount < q[1].amount ? q[0] : null;
}
export function wrapUp(list: Told[]): Line {
  const ok = list.filter((x) => x.result === "yes").length;
  const head: Line = { hi: T`${list.length} में से ${ok} से जवाब मिल गया।`, show: `${list.length} mein se ${ok} se jawab mil gaya.` };
  const low = cheapest(list);
  return low ? both(head, { hi: T`सबसे कम रेट ${low.to} का है, ${low.amount} रुपये।`, show: `Sabse kam rate ${low.to} ka hai, ${rs(low.amount)}.` }) : head;
}
/** Only a real talk is written, and only after the owner says so. A claim the supplier accepted is then followed. */
export function keep(list: Told[], shop: Shop): boolean {
  const at = new Date().toISOString();
  const rows: Talk[] = list.map(({ mission: m, state, result, words }) => ({ id: crypto.randomUUID(), at, kind: m.kind, to: m.to, about: m.about, result, by: state.by, amount: state.amount, words: words.slice(0, 200) }));
  const agreed = list.filter((x) => x.mission.kind === "claim" && x.result === "yes").map((x) => x.mission);
  const fresh = agreed.filter((m) => !m.claimIds.length).flatMap((m) => canClaim(shop).filter((c) => c.productId === m.productId && same(c.supplier, m.to))).map((c) => ({ ...c, id: crypto.randomUUID(), at, state: "asked" as const }));
  const ids = new Set(agreed.flatMap((m) => m.claimIds));
  return change((b) => ({ ...b, talks: [...rows, ...(b.talks ?? [])].slice(0, 100), claims: [...fresh, ...(b.claims ?? []).map((c) => (ids.has(c.id) ? { ...c, state: "asked" as const } : c))] }));
}
/** Someone named a day and it has come. A promise for the same day is asked about only from the next. */
export const promises = (book: Book, now: Date) => (book.talks ?? []).filter((x) => x.result === "yes" && x.by && !x.done && x.by <= dayOf(now) && dayOf(x.at) < dayOf(now));
export const settleTalk = (id: string) => change((b) => ({ ...b, talks: (b.talks ?? []).map((x) => (x.id === id ? { ...x, done: true } : x)) }));

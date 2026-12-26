import { suppliersOf } from "@/lib/shop/book";
import { readIntent, SURE } from "@/lib/ml/intent";
import { asHindi } from "@/lib/i18n/hindi";
import { alike, closeness, matchProduct } from "@/lib/engine/match";
import { planOffline } from "@/lib/shop/ask";
import { parseCount } from "@/lib/engine/count";
import { toLatinDigits } from "@/lib/engine/numbers";
import { isHindi, spokenIn } from "@/lib/i18n/follow";
import type { LangId } from "@/lib/i18n/langs";
import { J } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { isMany, jobIn } from "./jobs";
import { figures, said } from "./said";
import { lookFor, spotIn } from "./screens";
import { runTool, type Note, type Shop } from "./tools";
import { Call, type Found, type Reply, type Step } from "./types";

export interface Turn { q: string; a: string }
export interface Helpers {
  think: (body: { question: string; past: Turn[]; lang: LangId; found: { tool: string; facts: unknown; sources: string[] }[] }) => Promise<Step | null>;
  similar?: (query: string, notes: Note[]) => Promise<Note[]>;
  /** The id of the guide entry that answers a question, or null. */
  guide?: (query: string) => Promise<string | null>;
}

const numbers = (text: string) => (toLatinDigits(text).replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
/** Every figure the model says must already be in what the tools returned, or in the question. */
export function isGrounded(line: Line, question: string, found: { facts: unknown; say: Line }[]): boolean {
  const known = new Set([...numbers(question), ...found.flatMap((f) => [...numbers(JSON.stringify(f.facts)), ...numbers(f.say.hi), ...numbers(f.say.show)])]);
  return [...numbers(line.hi), ...numbers(line.show), ...Object.values(line.own ?? {}).flatMap(numbers)].every((n) => known.has(n));
}

/** A box or a weight is not a number of packets, so a sale said that way is asked about. */
const COUNTED = new Set(["piece", "unknown"]);
const SOLD = /(^|\s)(becha|beche|bechi|bech diya|bech diye|bika|bike|biki|sold|बेचा|बेचे|बेची|बेच दिया|बेच दिए|बिका|बिके|बिकी)(?=$|[\s,.।!])/i;
const NOT_PLAIN = /\?|kitn|kaun|kya|kab|udhaar|udhar|khaate|khate|khata|credit|kal |yesterday|कितन|कौन|क्या|कब|उधार|खाते|खाता|कल |नहीं|nahi/i;
/** A plain sale, such as "do Maggi becha cash", needs no model. Any doubt about an item or a number and it steps aside. */
export function plainSale(question: string, products: Shop["products"]): Call | null {
  if (!SOLD.test(question) || NOT_PLAIN.test(question)) return null;
  const pay = /(^|\s)(upi|online|scan|gpay|phonepe|यूपीआई|ऑनलाइन|स्कैन)(?=$|[\s,.।!])/i.test(question) ? "upi" : "cash";
  const given = /(?:^|[\s,])(\d{2,6})\s*(?:rupaye|rupay|rupees|rs|रुपये|रुपए|₹)?\s*(?:diye|diya|de diye|mile|दिए|दिये|दिया|मिले)(?=$|[\s,.।!])/i.exec(toLatinDigits(question));
  const goods = (given ? toLatinDigits(question).replace(given[0], " ") : question).replace(SOLD, " ").replace(/(^|\s)(maine|humne|abhi|aaj|cash|nakad|upi|online|scan|gpay|phonepe|mein|se|pe|par|मैंने|हमने|अभी|आज|कैश|नकद|यूपीआई|ऑनलाइन|स्कैन|में|से|पर)(?=$|[\s,.।!])/gi, " ").replace(/[.।!]+/g, " ").replace(/[\s,]+$/, "").trim();
  const lines = parseCount(goods);
  if (!lines.length || lines.some((l) => l.quantity === null || !COUNTED.has(l.unit) || !Number.isInteger(l.quantity) || !matchProduct(l.spoken, products).product)) return null;
  return Call.parse({ tool: "sell", pay, amount: given ? Number(given[1]) : null, lines: lines.map((l) => ({ item: matchProduct(l.spoken, products).product!.name, pieces: l.quantity! })) });
}

/** What a customer or the owner adds around an item: "bhaiya ek Maggi dena please". */
const POLITE = /(^|[\s,])(bhaiya|bhai|bhaiyya|uncle|aunty|please|zara|jara|ji|mujhe|humko|hume|dena|dedo|de do|de dijiye|dijiye|dijiyega|chahiye|chaiye|lena hai|le lo|lelo|give me|i want|cash|nakad|upi|online|scan|gpay|phonepe|mein|se|par|भैया|भाई|अंकल|आंटी|प्लीज|प्लीज़|ज़रा|जरा|जी|मुझे|हमको|हमें|देना|दे दो|दे दीजिए|दीजिए|दीजिएगा|चाहिए|लेना है|ले लो|कैश|नकद|यूपीआई|ऑनलाइन|स्कैन|में|से|पर)(?=$|[\s,.।!])/gi;
/** Stock, orders, bills and complaints also name items with numbers. None of those is a sale. */
const NOT_SALE = /(^|\s)(hai|hain|the|tha|thi|bach[aei]|aay[ae]|aa gay[ae]|baaki|nahi|है|हैं|थे|था|थी|बचे|बचा|आया|आए|बाकी|नहीं)(?=$|[\s,.।!])|order|mang|hata|nikal|khar?ab|toot|phat|gin|shelf|stock|daa?m|price|rate|phone|call|bill|supplier|khatam|expir|free|peti|box|carton|ऑर्डर|मंग|मँग|हटा|निकाल|खराब|ख़राब|टूट|फट|गिन|शेल्फ|स्टॉक|दाम|रेट|फोन|फ़ोन|बिल|सप्लायर|खत्म|ख़त्म|फ्री|मुफ्त|पेटी|डब्ब|बॉक्स/i;
/** "1 Maggi", said at the counter, is a sale by itself. Every word must be a number, an item or a polite filler, or it steps aside. */
export function counterSale(question: string, products: Shop["products"]): Call | null {
  if (NOT_PLAIN.test(question) || NOT_SALE.test(question)) return null;
  let text = question;
  for (let i = 0; i < 3; i++) text = text.replace(POLITE, "$1 ");
  // "Maggi do" can mean two or "give me", so it is not guessed.
  if (/(^|\s)(do|दो)[\s.,।!]*$/i.test(text) && figures(text).length === 1) return null;
  const lines = parseCount(text.replace(/[.।!]+/g, " "));
  if (!lines.length || lines.length > 6) return null;
  const all: { item: string; pieces: number }[] = [];
  for (const l of lines) {
    const p = matchProduct(l.spoken, products).product;
    if (!p?.price || l.quantity === null || !COUNTED.has(l.unit) || !Number.isInteger(l.quantity) || l.quantity < 1) return null;
    if (!l.spoken.split(" ").every((w) => w.length < 3 || matchProduct(w, products).product?.id === p.id || p.name.split(" ").some((x) => closeness(w, x) >= 0.75))) return null;
    all.push({ item: p.name, pieces: l.quantity });
  }
  return Call.parse({ tool: "sell", pay: /(^|\s)(upi|online|scan|gpay|phonepe|यूपीआई|ऑनलाइन|स्कैन)(?=$|[\s,.।!])/i.test(question) ? "upi" : "cash", lines: all });
}

/** The questions the Aage page answers, understood on the phone. A named supplier or customer still goes to the model. */
const AHEAD: [Call["tool"], RegExp][] = [
  ["events", /(tyohaar|tyohar|festival|त्योहार|त्यौहार).{0,30}(kab|kaun|kya|aane|agla|next|when|which|कब|कौन|क्या|आने|अगला)|(agla|aane wala|next|अगला|आने वाला) (tyohaar|tyohar|festival|त्योहार|त्यौहार)/i],
  ["money_ahead", /(pais[ae]|cash|money|पैसा|पैसे).{0,20}(kam pad|poor[ae] pad|khatam ho|run (out|short)|कम पड़|पूरे पड़|पूरा पड़)|(kise|kis supplier ko|किसे|किस सप्लायर को) pehle (paisa |paise )?(doon|dena|dun)|किसे पहले/i],
  ["slow_stock", /(kaun ?sa|kya|कौन सा).{0,20}(nahi bik raha|dheere bik|phansa|नहीं बिक रहा|धीरे बिक|फंसा)|slow (moving )?stock|dead stock/i],
  ["claims", /(claim|क्लेम).{0,20}(baaki|kitne|kya|pending|बाकी|कितने|क्या)/i],
  ["advice", /(salah|सलाह|advice)|(zyada kama|kamai badha|ज़्यादा कमा|कमाई बढ़ा).{0,20}(kaise|kya|कैसे|क्या)|what should i do (now|today|next)/i],
];
export const aheadCall = (q: string): Call | null => { const hit = AHEAD.find(([, r]) => r.test(q)); return hit ? Call.parse({ tool: hit[0] }) : null; };

/** With no internet or no model, plain word rules still cover the common questions. */
export function offlineCall(question: string): Call | null {
  const q = question.toLowerCase();
  const has = (...w: string[]) => w.some((x) => q.includes(x));
  const blank = { item: null, supplier: null, customer: null, query: null, period: null, amount: null, date: null, job: null, direction: null, pay: null, lines: [] };
  if (has("becha", "bech diya", "bika", "बेचा", "बिका") && /\d/.test(toLatinDigits(q))) {
    const lines = parseCount(q.replace(/becha|bech diya|bika|diya|cash|upi|बेचा|बिका|दिया/g, " ")).filter((l) => l.quantity !== null && COUNTED.has(l.unit)).map((l) => ({ item: l.spoken, pieces: l.quantity! }));
    return Call.parse({ ...blank, tool: "sell", lines, pay: has("upi") ? "upi" : "cash" });
  }
  if (has("bikri", "sale", "बिक्री")) return Call.parse({ ...blank, tool: "sales", period: has("hafte", "week", "हफ्ते") ? "week" : has("kal ", "कल") ? "yesterday" : "today" });
  if (has("mangana", "mangwana", "order", "मंगाना")) return Call.parse({ ...blank, tool: "order_plan" });
  if (has("khaata", "khata", "खाता", "खाते")) return Call.parse({ ...blank, tool: "khata" });
  const p = planOffline(question);
  if (p.tool === "none" || p.tool === "finished") return null;
  return Call.parse({ ...blank, tool: p.tool, supplier: p.unnamed ? null : question.slice(0, 120), item: p.tool === "last_rate" || p.tool === "last_delivery" ? question.slice(0, 120) : null });
}

/** Known names inside a sentence. */
const named = (question: string, names: string[]) => {
  const words = question.split(/[\s,?।.!]+/).filter((w) => w.length > 2);
  return names.map((n) => ({ n, s: Math.max(0, ...words.map((w) => Math.max(...n.split(" ").map((part) => alike(w, part))))) })).filter((x) => x.s >= 0.8).sort((a, b) => b.s - a.s)[0]?.n ?? null;
};
const EVERYONE = /(^|\s)(kis|kise|kisko|kiska|kiski|kisne|kaun|kul|sab|sabka|total|which|who|whose|किस|किसे|किसका|किसने|कौन|कुल|सब)(?=\s|$|\?)/i;

/** Answers common questions on the phone, with no waiting. It steps aside whenever a name is unclear. */
export function reflex(question: string, shop: Shop): Call | null {
  const sale = plainSale(question, shop.products);
  if (sale) return sale;
  const { intent, sure } = readIntent(question);
  if (sure < SURE || intent === "other" || intent === "search_notes") return null;
  const item = question.split(/[\s,?।.!]+/).map((w) => (w.length > 2 ? matchProduct(w, shop.products).product : null)).find(Boolean)?.name ?? null;
  const call = (rest: Record<string, unknown>) => Call.parse({ tool: intent, ...rest });
  switch (intent) {
    // "Profit on one Surf" asks about a piece, not about a day.
    case "profit": if (item && !/aaj|kal|hafte|week|today|yesterday|आज|कल|हफ/i.test(question)) return call({ item }); return call({ item, period: /hafte|week|हफ/i.test(question) ? "week" : /(^|\s)(kal|yesterday|कल)(\s|$)/i.test(question) ? "yesterday" : "today" });
    case "dues": case "problems": {
      const supplier = named(question, suppliersOf(shop.book));
      return supplier || EVERYONE.test(question) ? call({ supplier }) : null;
    }
    case "khata": {
      const customer = named(question, (shop.book.credits ?? []).map((c) => c.customer));
      return customer || EVERYONE.test(question) ? call({ customer }) : null;
    }
    case "last_rate": case "stock": case "forecast": return item ? call({ item }) : null;
    case "sales": return call({ item, period: /hafte|week|हफ्त|हफ़्त/i.test(question) ? "week" : /(^|\s)(kal|yesterday|कल)(\s|$)/i.test(question) ? "yesterday" : "today" });
    case "expiry": return call({ item });
    default: return call({});
  }
}

/** The commonest shop words in other languages, for when no model can be reached. */
const ABROAD: [string, RegExp][] = [
  ["bikri", /விற்பனை|అమ్మక|विक्री|વેચાણ|বিক্রি|বিক্ৰী|ਵਿਕਰੀ|ಮಾರಾಟ|വിൽപ്പന|വില്പന|ବିକ୍ରି|فروخت|vilpanai|ammak|vikri|vechan|marata|vilpana/i],
  ["mangana", /ஆர்டர்|ఆర్డర్|मागवा|मागवाय|ઓર્ડર|মাগাব|অর্ডার|ਮੰਗਵਾ|ਆਰਡਰ|ಆರ್ಡರ್|ഓർഡർ|ଅର୍ଡର|آرڈر/],
  ["khata", /கடன்|అప్పు|उधारी|ઉધાર|ধার|বাকি খাতা|ਉਧਾਰ|ಸಾಲ|കടം|ଧାର|ادھار/],
  ["hafte", /வாரம்|வார|వారం|आठवड|અઠવાડિ|সপ্তাহ|ਹਫ਼ਤ|ਹਫਤ|ವಾರ|ആഴ്ച|ସପ୍ତାହ|ہفتے/],
  ["kal ", /நேற்று|నిన్న|काल |ગઈકાલ|গতকাল|ਕੱਲ੍ਹ|ನಿನ್ನೆ|ഇന്നലെ|ଗତକାଲି/],
];
export const inShort = (q: string) => ABROAD.filter(([, r]) => r.test(q)).map(([w]) => w).join(" ");
const same = (a: string, b?: string) => !!b && a.replace(/[^\p{L}\p{M}\p{N}]/gu, "") === b.replace(/[^\p{L}\p{M}\p{N}]/gu, "");

const SORRY: Line = { hi: "यह मुझे नहीं पता। मेरे पास इसका हिसाब नहीं है।", show: "Yeh mujhe nahi pata. Mere paas iska hisaab nahi hai." };
const last = (found: Found[], say: Line, grounded: boolean): Reply => {
  const f = [...found].reverse().find((x) => x.action) ?? found.find((x) => x.panel) ?? found[0];
  const reply: Reply = { say, grounded, look: f?.look ?? null, sources: [...new Map(found.flatMap((x) => x.sources).map((s) => [s.id, s])).values()], panel: f?.panel ?? null, lit: f?.lit ?? null, action: f?.action ?? null, trail: found.map((x) => x.tool) };
  return { ...reply, look: lookFor(reply) };
};

/** Everything the phone understands by itself: jobs, screens, entries and common questions. */
export function quickCall(question: string, shop: Shop): Call | null {
  const job = jobIn(question);
  if (job) return Call.parse({ tool: "automate", job });
  const spot = spotIn(question, shop);
  if (spot) return Call.parse({ tool: "show_screen", query: spot });
  return said(question, shop) ?? aheadCall(question) ?? reflex(question, shop);
}

/** Think, look something up, think again: at most three rounds. Returns null when nobody was talking to it. */
export async function ask(question: string, past: Turn[], shop: Shop, help: Helpers, lang: LangId = "hinglish", /** The same sentence in the owner's language, when `question` is a translation of it. */ own?: string): Promise<Reply | null> {
  const mine = own && own !== question ? asHindi(own, lang) : null;
  const quick = quickCall(question, shop) ?? (mine ? quickCall(mine, shop) : null);
  if (quick) { const f = await runTool(quick, shop); return last([f], f.say, true); }
  const found: Found[] = [];
  for (let round = 0; round < 3; round++) {
    const step = await help.think({ question: own && own !== question ? `${question} (own words: ${own})`.slice(0, 400) : question, past, lang, found: found.map((f) => ({ tool: f.tool, facts: f.facts, sources: f.sources.map((s) => s.id) })) });
    if (!step) {
      if (found.length) break;
      const call = offlineCall(question) ?? offlineCall(inShort(`${question} ${own ?? ""}`));
      if (!call) return last([], SORRY, true);
      found.push(await runTool(call, shop, help.similar, help.guide));
      break;
    }
    if (step.kind === "ignore" && !found.length) return null;
    if (step.kind !== "calls" || !step.calls.length) {
      const plain = isHindi(lang);
      const say: Line = { hi: step.hi, show: step.show, ...(step.own && !plain ? { own: { [lang]: step.own } } : {}) };
      // Missing, in another language, or only the question again: the tools' own sentences, which are already translated, are better than Hindi.
      if (!plain && found.length && (!step.own || same(step.own, question) || same(step.own, own) || (lang !== "en-IN" && spokenIn(step.own, lang) !== lang))) break;
      // An answer is accepted only when it rests on lookups and invents no figure.
      if (found.length && say.hi && say.show && isGrounded(say, question, found)) return last(found, say, true);
      break;
    }
    // Several things in one breath, with something to write: done one after another, out loud.
    if (round === 0 && isMany(step.calls)) return { ...last([], { hi: "", show: "" }, true), action: { do: "many", calls: step.calls } };
    const seen = new Set(found.map((f) => f.tool + JSON.stringify(f.facts)));
    const fresh = await Promise.all(step.calls.map((c) => runTool(c, shop, help.similar, help.guide)));
    found.push(...fresh.filter((f) => !seen.has(f.tool + JSON.stringify(f.facts))));
    // A write is only ever proposed, using the tool's own wording, and waits for "haan".
    const action = fresh.find((f) => f.action);
    if (action) return { ...last([action], action.say, true), trail: found.map((f) => f.tool) };
    if (step.enough && fresh.length === 1 && round === 0) return last(fresh, fresh[0].say, true);
    if (!fresh.length) break;
  }
  if (!found.length) return last([], SORRY, true);
  // Fall back to the tools' own sentences, which are built from the records.
  const good = found.filter((f) => f.sources.length || f.panel);
  const use = (good.length ? good : found).slice(0, 2);
  return last(use, { hi: J(use.map((f) => f.say.hi), " "), show: use.map((f) => f.say.show).join(" ") }, true);
}

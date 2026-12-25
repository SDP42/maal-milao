import { closeness, matchProduct } from "@/lib/engine/match";
import { LANGS, type LangId } from "@/lib/i18n/langs";
import { D, J, T } from "@/lib/i18n/say";
import { advise } from "@/lib/shop/advice";
import { ahead, cashAhead, eventPlans, payFirst, planOf, slow } from "@/lib/shop/ahead";
import { away, countToday, papersDue, recordPage, unconfirmed } from "@/lib/shop/care";
import { suppliersOf } from "@/lib/shop/book";
import { records } from "@/lib/shop/brief";
import { insight } from "@/lib/shop/insights";
import { accounts } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import { hindiName, outlook, runTool, type Shop } from "./tools";
import { Call, type Look, type Panel, type Place, type Reply, type Spot, type Stop, type Tool } from "./types";

/** Words that ask to see something, and words that ask to hear it. */
const SEE = /dikha|khol|chalo|chaliye|le chal|(^|\s)(ja|jao|jaiye|open|show|page|screen|tab|panna|go to|take me|display)(?=$|[\s,.।!?])|दिखा|खोल|चलो|चलिए|ले चल|जाओ|पन्ना|पेज|स्क्रीन|टैब/i;
const HEAR = /bata|suna|padh|(^|\s)(tell|read|bolo|kya hai|what)(?=$|[\s,.।!?])|बता|सुना|पढ़|बोलो|क्या है/i;

/** First match wins, so the narrow names come first. The second value says whether asking to hear it also opens it. */
const NAMES: [Spot, RegExp, boolean][] = [
  ["aage/events", /tyohaa?r|festival|त्योहार|त्यौहार/i, true],
  ["aage/money", /((aage|agle|do hafte|future|next).{0,14}(pais[ae]|cash|money))|cash ?flow|(आगे|अगले|दो हफ्ते|दो हफ़्ते).{0,14}(पैसा|पैसे)/i, true],
  ["aage/people", /(grahak|customers?).{0,14}(band ho|kho|nahi aa|lost|stopped)|(ग्राहक).{0,14}(बंद|नहीं आ)/i, true],
  ["aage/papers", /kaagaz|kagaz|licen[cs]e|document|(bank|loan).{0,12}(record|kaagaz)|कागज|काग़ज़|लाइसेंस/i, true],
  ["aage/goods", /claim|scheme|(maal|stock) ki salah|क्लेम|स्कीम/i, true],
  ["forecast", /fore ?cast|andaa?z|prediction|future|aage (ka |ke |kya |ki )|bhavishya|फोरकास्ट|फ़ोरकास्ट|अंदाज|अंदाज़|भविष्य|आगे (का|के|क्या|की) /i, true],
  ["aage/do", /salah|advice|suggestion|(^|\s)aage($|\s)|सलाह|(^|\s)आगे($|\s)/i, true],
  ["dashboard", /dash ?board|chart|graph|report card|डैशबोर्ड|डेशबोर्ड|चार्ट|ग्राफ/i, true],
  ["bahi/supplier", /supplier.{0,12}(record|report)|सप्लायर.{0,12}(रिकॉर्ड|रिपोर्ट)/i, true],
  ["bahi/grahak", /(^|\s)qr(?=$|\s)|क्यूआर/i, false],
  ["bahi/maal", /(kya kya|konsa|kaunsa) maal aaya|aaya hua maal|आया हुआ माल/i, true],
  ["bahi/dena", /(^|\s)(bahi|ledger|account book)(?=$|\s)|(sab|saare|purane|all|old) bills?|बही|(सब|सारे|पुराने) बिल/i, true],
  ["shuru", /(apni|meri|my) (dukaan|dukan|shop) (jod|set|add)|saamaan jod|अपनी दुकान जोड़|सामान जोड़/i, true],
  ["dukaan", /delivery|(bill|maal) (mila|check|gin)|डिलीवरी|(बिल|माल) (मिला|गिन|चेक)/i, false],
  ["aaj/requests", /(grahak|customers?).{0,10}orders?|ग्राहक.{0,10}ऑर्डर/i, false],
  ["aaj/customers", /(grahak|customers?).{0,14}(awaaz|baat|feedback|shikayat|complain)|feedback|ग्राहक.{0,14}(आवाज|बात|शिकायत)/i, false],
  ["aaj/dues", /supplier.{0,14}(dena|baaki|paisa|due)|सप्लायर.{0,14}(देना|बाकी|पैसा)/i, false],
  ["aaj/report", /(aaj|din) ka hisaab|day report|आज का हिसाब/i, false],
  ["aaj/khata", /udhaa?r|khaa?ta|credit|उधार|खाता/i, false],
  ["aaj/profit", /munaa?fa|profit|kamai|मुनाफ|कमाई/i, false],
  ["aaj/expiry", /expiry|expire|एक्सपायरी/i, false],
  ["aaj/sales", /bikri|sales?|बिक्री/i, false],
  ["aaj/orders", /orders?|ऑर्डर/i, false],
  ["aaj/stock", /stock|shelf|maal|स्टॉक|शेल्फ|माल/i, false],
  ["aaj/cash", /cash|galla|कैश|गल्ला/i, false],
  ["aaj/helper", /helper|हेल्पर/i, false],
  ["aaj/jobs", /munshi ke kaam|pichh?le kaam|automation|मुंशी के काम|पिछले काम/i, false],
  ["aaj", /home|munshi (page|screen)|shuruaat|pehla panna|होम|पहला पन्ना/i, false],
];
const TIMED = /(^|\s)(kal|hafte|week|yesterday|mahine|month|कल|हफ्ते|हफ़्ते|महीने)(?=$|\s)/i;

const namedIn = (text: string, shop: Shop) => text.split(/[\s,?।.!]+/).filter((w) => w.length > 2).some((w) => matchProduct(w, shop.products).product || [...suppliersOf(shop.book).map((s) => s.split(" ")[0]), ...accounts(shop.book).map((a) => a.customer)].some((n) => closeness(w, n) >= 0.85));

/** Which screen a sentence asks for. A named person or item is a question, not a screen, and is left alone. */
export function spotIn(text: string, shop: Shop): Spot | null {
  const see = SEE.test(text);
  const short = text.trim().split(/\s+/).length <= 3;
  if (!see && !HEAR.test(text) && !short) return null;
  const hit = NAMES.find(([, r]) => r.test(text));
  if (!hit) return null;
  const [spot, , hear] = hit;
  if (!see && !hear) return null;
  // "Aage" alone is also how people say "next". It opens a page only with a verb.
  if (spot === "aage/do" && /^\W*(aage|आगे)\W*$/i.test(text)) return null;
  // "Claim likho" and "FSSAI licence 12 March tak" are things to write.
  if (/likh|jodo|add|लिख|जोड़/i.test(text) && !see && spot !== "shuru") return null;
  if (/(orders?|ऑर्डर) (taiyar|tayyar|bana|do(?=$|\s)|de diya|तैयार|बना|दो|दे दिया)|phone|call|फोन|फ़ोन/i.test(text)) return null;
  if (namedIn(text, shop) || (spot.startsWith("aaj/") && TIMED.test(text)) || (/\p{Nd}/u.test(text) && spot !== "dashboard")) return null;
  return spot;
}

export type Steer = { do: "next" } | { do: "back" } | { do: "again" } | { do: "close" } | { do: "scroll"; by: 1 | -1 } | { do: "help" } | { do: "story" } | { do: "lang"; lang: LangId } | { do: "big"; on: boolean } | { do: "quiet"; on: boolean };
const only = (words: string) => new RegExp(`^[\\s,]*(?:munshi|मुंशी)?[\\s,]*(?:${words})[\\s.,!?।]*$`, "i");
const STEER: [Steer, RegExp][] = [
  [{ do: "next" }, only("aage|aage (?:badho|badhiye|chalo|chaliye|batao)|agla|agla batao|next|next one|skip|chhodo aage|aur batao|aur sunao|आगे|आगे (?:बढ़ो|बढ़िए|चलो|बताओ)|अगला|नेक्स्ट|और बताओ|और सुनाओ")],
  [{ do: "back" }, only("pichh?la|pichh?la batao|peeche|peeche (?:chalo|jao)|previous|go back|back|पिछला|पीछे|पीछे (?:चलो|जाओ)")],
  [{ do: "again" }, only("phir se|phir se (?:bolo|batao|sunao)|dobara|dobara (?:bolo|batao|sunao)|kya kaha|kya bola|repeat|say (?:it|that) again|फिर से|फिर से (?:बोलो|बताओ|सुनाओ)|दोबारा|दोबारा (?:बोलो|बताओ|सुनाओ)|क्या कहा|रिपीट")],
  [{ do: "close" }, only("band karo|ise band karo|close|close (?:it|this)|hatao ise|wapas jao|बंद करो|इसे बंद करो|वापस जाओ")],
  [{ do: "scroll", by: 1 }, only("neeche|neeche (?:karo|jao|chalo|dikhao)|scroll down|down|नीचे|नीचे (?:करो|जाओ|दिखाओ)")],
  [{ do: "scroll", by: -1 }, only("upar|upar (?:karo|jao|chalo|dikhao)|scroll up|up|ऊपर|ऊपर (?:करो|जाओ|दिखाओ)")],
  [{ do: "story" }, /^(?:mujhe |मुझे )?(?:(?:app|shop|dukaan|dukan) ki |ऐप की |दुकान की )?(?:kahani|kahaani|story(?: mode)?|कहानी|स्टोरी(?: मोड)?)(?: (?:sunao|dikhao|shuru karo|chalao|batao|start|play|सुनाओ|दिखाओ|शुरू करो|चलाओ|बताओ))?$/i],
  [{ do: "help" }, only("help|madad|madad karo|kya (?:kya )?(?:bol|kar|pooch|puch) sakt[aei] (?:hoon|hun|ho|hain)|main kya (?:kya )?(?:bol|kar|pooch) sakt[aei] (?:hoon|hun)|what can i say|मदद|मदद करो|(?:मैं )?क्या (?:क्या )?(?:बोल|कर|पूछ) सकत[ाेी] (?:हूं|हूँ|हो|हैं)")],
  [{ do: "big", on: true }, only("bade akshar|akshar bade karo|bada likho|bigger text|बड़े अक्षर|अक्षर बड़े करो|बड़ा लिखो")],
  [{ do: "big", on: false }, only("chh?ote akshar|akshar chh?ote karo|smaller text|छोटे अक्षर|अक्षर छोटे करो")],
  [{ do: "quiet", on: true }, only("chup raho|chup ho jao|awaaz band karo|mute|be quiet|चुप रहो|चुप हो जाओ|आवाज़ बंद करो|आवाज बंद करो")],
  [{ do: "quiet", on: false }, only("bolna shuru karo|awaaz chalu karo|awaaz kholo|unmute|speak again|बोलना शुरू करो|आवाज़ चालू करो|आवाज चालू करो")],
];
const HINDI_LANG: Partial<Record<LangId, string>> = { "hi-IN": "हिंदी|हिन्दी", "en-IN": "अंग्रेजी|अंग्रेज़ी|इंग्लिश|angrezi", "bn-IN": "बंगाली|बांग्ला|bangla", "te-IN": "तेलुगु|तेलुगू", "mr-IN": "मराठी", "ta-IN": "तमिल", "gu-IN": "गुजराती", "kn-IN": "कन्नड़|कन्नड", "ml-IN": "मलयालम", "pa-IN": "पंजाबी", "od-IN": "उड़िया|ओड़िया|oriya|odiya", "ur-IN": "उर्दू", "as-IN": "असमिया", "mai-IN": "मैथिली", "ne-IN": "नेपाली", "kok-IN": "कोंकणी", "sd-IN": "सिंधी", "ks-IN": "कश्मीरी", "doi-IN": "डोगरी", "sa-IN": "संस्कृत", "brx-IN": "बोडो", "mni-IN": "मणिपुरी", "sat-IN": "संथाली", "hinglish": "हिंग्लिश" };

/** The language named in a sentence, such as "Tamil mein bolo". */
export const languageIn = (text: string): LangId | null => (/(^|\s)(mein|me|main|in|to|bhasha|language|में|भाषा)(?=$|[\s,.।!])/i.test(text) ? LANGS.find(([id, , english]) => new RegExp(`(^|\\s)(${english}${HINDI_LANG[id] ? `|${HINDI_LANG[id]}` : ""})(?=$|[\\s,.।!])`, "i").test(text))?.[0] ?? null : null);

/** Said about the supplier's man, not about the owner's own screen. */
const ABOUT_HIM = /supplier|driver|(^|\s)(unhe|unko|inhe|inko|usko)(?=\s)|सप्लायर|ड्राइवर|उन्हें|उनको|इन्हें|इनको|उसको|उसे/i;

/** Words that move about the app. They must be nearly the whole sentence, so shop talk cannot set them off. */
export function steerIn(text: string): Steer | null {
  const hit = STEER.find(([, r]) => r.test(text));
  if (hit) return hit[0];
  if (text.trim().split(/\s+/).length <= 7 && /bol|baat|bata|speak|talk|language|bhasha|switch|change|likho|बोल|बात|बता|भाषा/i.test(text)) {
    const lang = ABOUT_HIM.test(text) ? null : languageIn(text);
    if (lang) return { do: "lang", lang };
  }
  return null;
}

/** Where the answer to a question can be seen. Nothing listed means the answer lights up on Munshi's own screen. */
const HOME: Partial<Record<Tool, Look>> = {
  events: { place: "aage/events", mark: "Aage ke din" }, advice: { place: "aage/do", mark: "advice" }, money_ahead: { place: "aage/money", mark: "Do hafte ka paisa" },
  slow_stock: { place: "aage/goods", mark: "Kitne din ka maal pada hai" }, forecast: { place: "aage/goods", mark: "Kitne din ka maal pada hai" }, claims: { place: "aage/goods", mark: "Supplier se wapas lena hai" }, problems: { place: "bahi/supplier" }, deals: { place: "bahi/supplier", mark: "deals" },
};
const PLAIN = new Set<Tool>(["how_to", "brief", "search_notes"]);
export function lookFor(reply: Reply): Look | null {
  if (reply.look) return reply.look;
  if (reply.action || !reply.trail.length) return null;
  const home = reply.trail.map((x) => HOME[x]).find(Boolean);
  return home ?? (reply.trail.every((x) => PLAIN.has(x)) ? null : { place: "aaj" });
}

const PANEL_CALL: Partial<Record<Panel | "helper", Record<string, unknown>>> = { sales: { tool: "sales", period: "today" }, khata: { tool: "khata" }, stock: { tool: "stock" }, dues: { tool: "dues" }, suppliers: { tool: "dues" }, orders: { tool: "order_plan" }, cash: { tool: "drawer" }, profit: { tool: "profit", period: "today" }, expiry: { tool: "expiry" }, requests: { tool: "customer_orders" }, report: { tool: "day_report" } };
const line = (hi: string, show: string): Line => ({ hi, show });
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** The walk: what to turn to and what to say there. One breath at each stop, and never more than five. */
export async function walk(spot: Spot, shop: Shop): Promise<Stop[]> {
  const { book, products } = shop;
  const name = (id: string) => { const p = products.find((x) => x.id === id); return p ? hindiName(p) : id; };
  const tool = async (call: Record<string, unknown>) => (await runTool(Call.parse(call), shop)).say;
  const at = (place: Place, mark: string, say: Line): Stop => ({ look: { place, mark }, say });
  const wait = line("अंदाज़े के लिए सात दिन की बिक्री चाहिए। तब तक नहीं बता सकती।", "Andaaze ke liye 7 din ki bikri chahiye. Tab tak nahi bata sakti.");

  const month = (): Stop[] => {
    const all = ahead(shop, 30);
    if (!all.length) return [at("aage/events", "Agle 30 din ki bikri ka andaaza", wait)];
    const sum = (key: "plain" | "daily") => Math.round(all.reduce((n, a) => n + a[key].reduce((x, y) => x + y, 0) * (a.price ?? 0), 0));
    const [plain, total] = [sum("plain"), sum("daily")];
    return [at("aage/events", "Agle 30 din ki bikri ka andaaza", total - plain > 0
      ? line(T`अंदाज़ा है, तीस दिन में ${total} रुपये की बिक्री होगी। उसमें ${total - plain} रुपये त्योहार की बढ़त है।`, `Andaaza hai, 30 din mein ${rs(total)} ki bikri hogi. Usmein ${rs(total - plain)} tyohaar ki badhat hai.`)
      : line(T`अंदाज़ा है, तीस दिन में ${total} रुपये की बिक्री होगी।`, `Andaaza hai, 30 din mein ${rs(total)} ki bikri hogi.`))];
  };
  const runOut = (): Stop[] => {
    const soon = outlook(shop).filter((o) => o.days !== null).slice(0, 3);
    return soon.length ? [at("aage/goods", "Kitne din ka maal pada hai", line(T`सबसे पहले यह ख़त्म होंगे: ${J(soon.map((o) => o.days ? T`${name(o.productId)} ${o.days} दिन में` : T`${name(o.productId)} आज`))}।`, `Sabse pehle yeh khatam honge: ${soon.map((o) => `${o.item} ${o.days ? `${o.days} din mein` : "aaj"}`).join(", ")}.`))] : [];
  };
  const money = async (): Promise<Stop[]> => [at("aage/money", "Do hafte ka paisa", await tool({ tool: "money_ahead" }))];
  const top = (n: number): Stop[] => advise(shop).slice(0, n).map((a) => at("aage/do", `advice-${a.id}`, a.say));

  switch (spot) {
    case "forecast": { const next = eventPlans(shop, 45).length ? [at("aage/events", "Aage ke din", await tool({ tool: "events" }))] : []; return [...month(), ...next, ...runOut(), ...(cashAhead(shop) ? await money() : []), ...top(1)]; }
    case "aage/do": { const list = top(3); return list.length ? list : [{ look: { place: spot }, say: line("अभी कोई ज़रूरी काम नहीं दिखता।", "Abhi koi zaroori kaam nahi dikhta.") }]; }
    case "aage/events": return [at(spot, "Aage ke din", await tool({ tool: "events" })), ...month()];
    case "aage/money": {
      const first = payFirst(shop)[0]; const upi = unconfirmed(shop).length;
      return [...(planOf(book).cash === undefined ? [at(spot, "Do hafte ka paisa", line("अभी हाथ में कितने रुपये हैं?", "Abhi haath mein kitne rupaye hain?"))] : await money()),
        ...(first ? [at(spot, "Pehle kise dena hai", line(T`पहले ${first.supplier} को ${first.amount} रुपये दीजिए।`, `Pehle ${first.supplier} ko ${rs(first.amount)} dijiye.`))] : []),
        ...(upi ? [at(spot, "UPI aaya ya nahi?", line(T`${upi} यूपीआई बिक्री पक्की करनी है। बैंक ऐप में देखिए।`, `${upi} UPI bikri pakki karni hai. Bank app mein dekhiye.`))] : [])];
    }
    case "aage/goods": { const count = countToday(shop); return [at(spot, "Supplier se wapas lena hai", await tool({ tool: "claims" })), ...runOut(), ...(slow(shop).length ? [at(spot, "Kitne din ka maal pada hai", await tool({ tool: "slow_stock" }))] : []), ...(count.length ? [at(spot, "Aaj yeh paanch gin lijiye", line(T`आज ${count.length} चीज़ें गिन लीजिए। बोलिए, स्टॉक गिनवाओ।`, `Aaj ${count.length} cheezein gin lijiye. Boliye, stock ginwao.`))] : [])]; }
    case "aage/people": { const g = away(shop)[0]; return [at(spot, "Naya udhaar doon ya nahi?", await tool({ tool: "credit_check" })), ...(g ? [at(spot, "Jo grahak aana band ho gaye", line(T`${g.customer} हर ${g.every} दिन में आते थे। अब ${g.days} दिन से नहीं आए।`, `${g.customer} har ${g.every} din mein aate the. Ab ${g.days} din se nahi aaye.`))] : [])]; }
    case "aage/papers": {
      const r = recordPage(shop); const p = papersDue(shop)[0];
      return [at(spot, "Bank ko dikhane ka record", line(T`आपकी बही में ${Math.round(r.sales)} रुपये की बिक्री लिखी है। यह क्रेडिट स्कोर नहीं है।`, `Aapki bahi mein ${rs(r.sales)} ki bikri likhi hai. Yeh credit score nahi hai.`)),
        at(spot, "Licence aur kaante ki tareekh", p ? line(T`${p.name} की तारीख़ ${D(p.until)} है।`, `${p.name} ki tareekh ${p.until} hai.`) : line("कोई कागज़ नहीं लिखा है। कागज़ का नाम और तारीख़ बोलिए।", "Koi kaagaz nahi likha hai. Kaagaz ka naam aur tareekh boliye."))];
    }
    case "dashboard": {
      const i = insight(shop, 30);
      if (!i.bills) return [{ look: { place: spot }, say: line("इन दिनों की कोई बिक्री नहीं लिखी है।", "In dinon ki koi bikri nahi likhi hai.") }];
      const best = [...i.items].filter((x) => x.profit !== null).sort((a, b) => b.profit! - a.profit!)[0];
      const busy = i.hours.reduce((a, h) => (h.sales > a.sales ? h : a), i.hours[0]);
      return [...(i.caught ? [at(spot, "caught", line(T`तीस दिन में बिल मिलाने से ${Math.round(i.caught)} रुपये का फ़र्क पकड़ा गया।`, `30 din mein bill milane se ${rs(i.caught)} ka farak pakda gaya.`))] : []),
        at(spot, "sales", i.change ? line(T`बिक्री ${Math.round(i.sales)} रुपये, पहले से ${Math.abs(i.change)} प्रतिशत ${i.change > 0 ? "ज़्यादा" : "कम"}।`, `Bikri ${rs(i.sales)}, pehle se ${Math.abs(i.change)}% ${i.change > 0 ? "zyada" : "kam"}.`) : line(T`बिक्री ${Math.round(i.sales)} रुपये।`, `Bikri ${rs(i.sales)}.`)),
        ...(best ? [at(spot, "items", line(T`सबसे ज़्यादा कमाई ${name(best.productId)} से हुई, ${Math.round(best.profit!)} रुपये।`, `Sabse zyada kamai ${best.item} se hui, ${rs(best.profit!)}.`))] : []),
        ...(busy?.sales ? [at(spot, "hours", line(T`सबसे ज़्यादा बिक्री ${busy.hour % 12 || 12} से ${(busy.hour + 1) % 12 || 12} बजे के बीच होती है।`, `Sabse zyada bikri ${busy.hour % 12 || 12} se ${(busy.hour + 1) % 12 || 12} baje ke beech hoti hai.`))] : [])];
    }
    case "bahi/dena": return [at(spot, "dena", await tool({ tool: "dues" }))];
    case "bahi/maal": return [at(spot, "maal", await tool({ tool: "stock" }))];
    case "bahi/supplier": { const r = records(book).filter((x) => x.short || x.rates.length).slice(0, 3); return [at(spot, "supplier", r.length ? line(J(r.map((x) => T`${x.supplier} से ${x.short} बार माल कम आया।`), " "), r.map((x) => `${x.supplier} se ${x.short} baar maal kam aaya.`).join(" ")) : line("किसी सप्लायर का फ़र्क नहीं लिखा है।", "Kisi supplier ka farak nahi likha hai."))]; }
    case "bahi/grahak": return [at(spot, "grahak", line("यह क्यूआर काउंटर पर लगाइए। ग्राहक स्कैन करके बोलेगा।", "Yeh QR counter par lagaiye. Grahak scan karke bolega."))];
    case "dukaan": return [{ look: { place: spot }, say: line("माल का नाम और गिनती बोलिए। हो जाए तो बोलिए, गिनती पूरी।", "Maal ka naam aur ginti boliye. Ho jaye toh boliye, ginti poori.") }];
    case "shuru": return [{ look: { place: spot }, say: line("यहां बोलकर अपना सामान जोड़िए।", "Yahan bolkar apna saamaan jodiye.") }];
    case "aaj": return [{ look: { place: spot }, say: line("ठीक है, बोलिए।", "Theek hai, boliye.") }];
    default: {
      const panel = spot.slice(4) as Panel | "helper";
      const call = PANEL_CALL[panel];
      const say = call ? await tool(call) : panel === "customers" ? line("ग्राहकों की बातें यह रहीं।", "Grahakon ki baatein yeh rahin.") : panel === "helper" ? line("यह कोड हेल्पर को दिखाइए। वह अपने फ़ोन से गिनेगा।", "Yeh code helper ko dikhaiye. Woh apne phone se ginega.") : line("यह रहा।", "Yeh raha.");
      return [{ look: { place: spot as Place }, say }];
    }
  }
}

/** What to say on each screen. Shown as hints, and read out when the owner asks for help. */
export const HINTS: Record<string, string[]> = {
  aaj: ["Forecast dikhao", "Do Maggi becha, 100 diye", "Gupta Agency ko phone karke order do"],
  dukaan: ["Surf 18, Maggi 40", "Ginti poori", "Sample bill lagao"],
  bahi: ["Supplier ka record dikhao", "Shree Traders ko paise de diye", "Dashboard kholo"],
  aage: ["5000 mein kya mangaun?", "Maggi ka daam 16 karun toh?", "Stock ginwao"],
  dashboard: ["7 din ka dikhao", "Dashboard sunao", "Forecast dikhao"],
  shuru: ["Munshi, home kholo"],
};
export const helpLine = (screen: string): Line => (({
  dukaan: line("माल का नाम और गिनती बोलिए। फिर गिनती पूरी, और फ़ोटो लो।", "Maal ka naam aur ginti boliye. Phir ginti poori, aur photo lo."),
  bahi: line("सप्लायर का रिकॉर्ड, सब बिल, या किसे कितना देना है, यह पूछिए।", "Supplier ka record, sab bill, ya kise kitna dena hai, yeh poochhiye."),
  aage: line("पूछिए, इतने पैसे में क्या मंगाऊं, या दाम बढ़ाऊं तो क्या होगा।", "Poochhiye, itne paise mein kya mangaun, ya daam badhaun toh kya hoga."),
  dashboard: line("बोलिए, सात दिन का दिखाओ, या डैशबोर्ड सुनाओ।", "Boliye, 7 din ka dikhao, ya dashboard sunao."),
} as Record<string, Line>)[screen] ?? line("बोलिए, फ़ोरकास्ट दिखाओ, दो मैगी बेचा, या किसी सप्लायर को फ़ोन करो।", "Boliye, forecast dikhao, do Maggi becha, ya kisi supplier ko phone karo."));

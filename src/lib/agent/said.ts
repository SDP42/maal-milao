import { isRequest, words } from "@/lib/engine/count";
import { readNumber } from "@/lib/engine/numbers";
import { suppliersOf } from "@/lib/shop/book";
import { accounts } from "@/lib/shop/till";
import { broughtBy } from "@/lib/shop/care";
import { measureOfItem, termsIn } from "@/lib/shop/deals";
import { costAt } from "@/lib/shop/profit";
import { otherNames } from "@/lib/engine/loose";
import { closeness, matchProduct, roman } from "@/lib/engine/match";
import { nameIn } from "./tiles";
import type { Shop } from "./tools";
import { Call } from "./types";

/** Every number in a sentence, in order: "paanch hazaar mein" gives 5000. */
export function figures(text: string): number[] {
  const all = words(text);
  const out: number[] = [];
  for (let i = 0; i < all.length;) { const n = isRequest(all, i) ? null : readNumber(all, i); if (n) { out.push(n.value); i += n.used; } else i++; }
  return out;
}
const has = (text: string, r: string) => new RegExp(`(^|[\\s,])(${r})(?=$|[\\s,.।!?])`, "i").test(text);
const nearest = nameIn;

const PROMISE = /(^|[\s,])(bol[aei]|bol (?:diya|gaya|raha)|kaha|bataya|batayi|bataye|tay|pakk?[aei]|deal|waa?da|vaa?da|promised?|agreed|said|quoted|बोल[ाेी]|कहा|बताय[ाे]|बताई|तय|पक्क[ाेी]|डील|वादा|वायदा)(?=$|[\s,.।!?])/i;
const ASKING = /\?|kitn|kaun|kis|(^|\s)(kya|what|which)(?=\s|$)|कितन|कौन|किस|क्या/i;
/** "Gupta ne Surf 118 bola": what a supplier promised, or a question about it. With no supplier named, it is whoever brought that item last. */
function promise(text: string, shop: Shop): Call | null {
  if (!PROMISE.test(text)) return null;
  const supplier = nearest(text, suppliersOf(shop.book));
  // The supplier's own name is taken out first, so "Parle Agency" is not heard as Parle-G.
  const all = text.split(/[\s,?।.!]+/).filter((w) => w.length > 2 && !supplier?.split(" ").some((x) => x.length > 2 && Math.max(closeness(w, x), closeness(roman(w), x)) >= 0.82));
  const p = all.map((w) => matchProduct(w, shop.products).product).find(Boolean) ?? null;
  const item = p?.name ?? all.find((w) => otherNames(w).length) ?? null;
  if (ASKING.test(text)) return supplier || (item && has(text, "supplier|सप्लायर")) ? Call.parse({ tool: "deals", supplier, item: p?.name ?? null }) : null;
  const from = supplier ?? (p && broughtBy(shop.book, p.id)?.supplier) ?? null;
  if (!item || !from || (!supplier && !has(text, "tay|deal|pakka|pakki|तय|डील|पक्का|पक्की"))) return null;
  const terms = termsIn(text, p ? costAt(shop.book, p.id, shop.now.toISOString()) : null, { packSize: p?.packSize, loose: measureOfItem(shop.book, p?.id ?? null, item) !== "piece" });
  return terms && Call.parse({ tool: "deal", supplier: from, item, amount: terms.rate, query: terms.buy ? `${terms.buy}+${terms.free}` : null, lines: terms.ordered ? [{ item, pieces: terms.ordered }] : [] });
}

/** Entries and sums said in plain words, understood on the phone with no internet. A sentence that fits none of them goes on to the model. */
export function said(text: string, shop: Shop): Call | null {
  const item = () => text.split(/[\s,?।.!]+/).filter((w) => w.length > 2).map((w) => matchProduct(w, shop.products).product).find(Boolean)?.name ?? null;
  const n = figures(text);
  const make = (c: Record<string, unknown>) => Call.parse(c);

  const word = promise(text, shop);
  if (word) return word;
  if (has(text, "free|muft|फ्री|मुफ्त|मुफ़्त") && n.length === 2 && has(text, "par|pe|on|plus|पर|प्लस")) { const p = item(); if (p) return make({ tool: "scheme_check", item: p, lines: [{ item: p, pieces: n[0] }, { item: "free", pieces: n[1] }] }); }
  if (n.length === 1 && has(text, "mein|me|में|in") && /kya (kya )?(mang|lu|loo|khareed|order)|क्या (क्या )?(मंग|मँग|लूं|लूँ|खरीद|ऑर्डर)|what (should|can|to)/i.test(text)) return make({ tool: "spend_plan", amount: n[0] });
  if (/daa?m|price|rate|दाम|रेट/i.test(text) && n.length === 1) {
    const p = item();
    if (p && /(kar|badha|rakh|ho)[a-z]*\s+to+h?(\s|\?|$)|what if|(कर|बढ़ा|रख|हो)\S*\s+तो/i.test(text)) return make({ tool: "raise_check", item: p, amount: n[0] });
    if (p && has(text, "karo|kar do|kardo|rakho|likho|set|badlo|करो|कर दो|रखो|लिखो|बदलो")) return make({ tool: "set_price", item: p, amount: n[0] });
  }
  if (/udhaa?r.{0,12}(doon|du+n?(\s|\?|$)|de sakt|dena chahiye|de doon)|उधार.{0,12}(दूं|दूँ|दे सकत|देना चाहिए)|(give|safe).{0,20}credit/i.test(text)) { const customer = nearest(text, accounts(shop.book).map((a) => a.customer)); if (customer || has(text, "kise|kisko|kis|किसे|किसको|whom|who")) return make({ tool: "credit_check", customer }); }
  if (/(stock|shelf|maal|स्टॉक|शेल्फ|माल) (gin[wv]a|ki ginti kar|गिनवा|की गिनती कर)|gin[wv]ao|गिनवाओ|count (the )?(stock|shelf) (with|together)/i.test(text)) return make({ tool: "count_list" });
  if (/(haath|hath|jeb) (mein|me)|(हाथ|जेब) में|cash in hand/i.test(text) && n.length === 1) return make({ tool: "cash_in_hand", amount: n[0] });
  if (/gall[ae]|drawer|cash (milao|count)|गल्ल[ाे]|कैश मिलाओ/i.test(text) && (n.length === 1 || /mila|gin|count|मिला|गिन/i.test(text))) return make({ tool: "drawer", amount: n[0] ?? null });
  if (/(de diy|diye|diya|chuka|pay kar|paid|दे दि|दिए|दिये|चुका)/i.test(text) && has(text, "ko|को|to|paid")) { const supplier = nearest(text, suppliersOf(shop.book)); if (supplier && !/order|ऑर्डर/i.test(text)) return make({ tool: "paid_supplier", supplier, amount: n[0] ?? null }); }
  if (n.length === 1 && n[0] > 0 && !item() && !/\?|kitn|कितन/i.test(text)) {
    const customer = nearest(text, accounts(shop.book).map((a) => a.customer));
    if (customer && has(text, "ne|ने|from") && /diy[ae]|lauta|wapas|jama|chuka|दिए|दिये|दिया|लौटा|वापस|जमा|चुका/i.test(text)) return make({ tool: "credit", customer, amount: n[0], direction: "paid" });
    if (customer && /udhaa?r|उधार/i.test(text) && has(text, "ko|ka|ke|को|का|के")) return make({ tool: "credit", customer, amount: n[0], direction: "took" });
  }
  if (n.length === 1 && n[0] >= 1 && n[0] <= 90 && /(^|\s)(din|days?|दिन)(?=\s|$)/i.test(text) && /kharab|claim|wapas|waapas|badal|return|shikayat|damage|bata\w+ (hota|padta)|खराब|ख़राब|क्लेम|वापस|बदल|शिकायत|बताना (होता|पड़ता)/i.test(text) && !/\?|kitn|कितन/i.test(text)) {
    const supplier = nearest(text, suppliersOf(shop.book));
    if (supplier) return make({ tool: "claim_days", supplier, amount: n[0] });
  }
  if (n.length === 1 && /kharab|toot|phat|damage|broken|खराब|ख़राब|टूट|फट/i.test(text)) { const p = item(); if (p) return make({ tool: "claim", item: p, amount: n[0], query: "damage" }); }
  if (/upi|यूपीआई/i.test(text) && /aa ga|aa chuk|mil ga|sab aay|आ ग|मिल ग|came|received|arrived/i.test(text)) return make({ tool: "upi_arrived" });
  if (/order|ऑर्डर/i.test(text) && /de diya|le ga|दे दिया|ले ग|handed over|picked up/i.test(text)) { const customer = nearest(text, (shop.orders ?? []).map((o) => o.body.name)); return make({ tool: "order_given", customer }); }
  if (/(maang|poochh|puchh|माँग|मांग|पूछ|asked for).{0,40}(nahi|khatam|नहीं|ख़त्म|खत्म|not|did ?n.t)/i.test(text) && !/\?|kya\b|क्या/i.test(text)) {
    const p = item();
    if (p) return make({ tool: "missed", item: p });
  }
  return null;
}

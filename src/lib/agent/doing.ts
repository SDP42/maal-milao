import { closeness, matchProduct } from "@/lib/engine/match";
import { D, J, T } from "@/lib/i18n/say";
import { basket, creditCheck, raise, scheme } from "@/lib/shop/ahead";
import { broughtBy, countToday, unconfirmed } from "@/lib/shop/care";
import { dues, suppliersOf } from "@/lib/shop/book";
import { measureOfItem, openDeals, terms } from "@/lib/shop/deals";
import { toDate } from "@/lib/shop/expiry";
import { costAt, margins } from "@/lib/shop/profit";
import { dayOf, saleTotal, today } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import { hindiName, type Shop } from "./tools";
import type { Action, Call, Found, Look, Source } from "./types";

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const line = (hi: string, show: string): Line => ({ hi, show });
const MONEY: Source = { id: "bills", label: "Supplier ke bill" };
const GUESS: Source = { id: "forecast", label: "Bikri ka andaaza" };

/** The sums and the entries that used to need typing. Every figure comes from the book; a write is only proposed. */
export function doing(call: Call, shop: Shop): Found | null {
  const { tool } = call;
  const { book, products } = shop;
  const first = call.lines[0];
  const p = (call.item || first?.item) ? matchProduct(call.item ?? first.item, products).product : null;
  const say = (l: Line, look: Look | null, rest: Partial<Found> = {}): Found => ({ tool, say: l, facts: { answer: l.show }, sources: [], panel: null, lit: p?.id ?? null, action: null, look, ...rest });
  const unknown = (l: Line): Found => ({ tool, say: l, facts: { found: false }, sources: [], panel: null, lit: null, action: null });
  const propose = (l: Line, action: Action, look: Look | null): Found => say(l, look, { action, facts: {} });
  const which = unknown(line("कौन सा माल?", "Kaun sa maal?"));

  switch (tool) {
    case "scheme_check": {
      if (!p) return which;
      const buy = call.lines[0]?.pieces; const free = call.lines[1]?.pieces;
      if (!buy || free === undefined) return unknown(line("कितने पर कितने मुफ़्त?", "Kitne par kitne free?"));
      const rate = costAt(book, p.id, shop.now.toISOString());
      const look: Look = { place: "aage/goods", mark: "Scheme leni chahiye?", fill: { item: p.id, buy, free } };
      const s = rate ? scheme(shop, p.id, buy, free, rate, 1) : null;
      if (!s) return say(line(T`${hindiName(p)} का खरीद भाव किसी बिल में नहीं है।`, `${p.name} ka khareed bhaav kisi bill mein nahi hai.`), look, { facts: { found: false } });
      const each = Math.round(s.each * 100) / 100;
      return say(s.verdict === "unknown" ? line(T`एक पीस ${each} रुपये का पड़ेगा। कितना बिकेगा, यह अभी नहीं पता।`, `Ek piece ${rs(each)} ka padega. Kitna bikega, yeh abhi nahi pata.`)
        : s.verdict === "take" ? line(T`हां, ले सकते हैं। एक पीस ${each} रुपये का पड़ेगा और करीब ${s.days} दिन में बिक जाएगा।`, `Haan, le sakte hain. Ek piece ${rs(each)} ka padega aur kareeb ${s.days} din mein bik jayega.`)
        : line(T`मत लीजिए। सब बिकने में करीब ${s.days} दिन लगेंगे।`, `Mat lijiye. Sab bikne mein kareeb ${s.days} din lagenge.`), look, { sources: [MONEY, GUESS], facts: s });
    }
    case "raise_check": {
      if (!p) return which;
      const m = margins(book, products).find((x) => x.productId === p.id);
      if (!m) return unknown(line(T`${hindiName(p)} का खरीद भाव किसी बिल में नहीं है।`, `${p.name} ka khareed bhaav kisi bill mein nahi hai.`));
      const look: Look = { place: "aage/goods", mark: "Daam badhaun toh?", fill: { item: p.id, price: call.amount ?? m.price + 1 } };
      const r = raise(m.price, m.cost, look.fill!.price!);
      if (!r) return say(line(T`अभी का दाम ${m.price} रुपये है। उससे ज़्यादा बताइए।`, `Abhi ka daam ${rs(m.price)} hai. Usse zyada bataiye.`), look);
      const after = Math.round(r.after * 100) / 100;
      return say(line(T`${look.fill!.price!} रुपये करने पर एक पर ${after} रुपये बचेंगे। बिक्री ${r.canLose} प्रतिशत घटे तब तक फ़ायदा है।`, `${rs(look.fill!.price!)} karne par ek par ${rs(after)} bachenge. Bikri ${r.canLose}% ghate tab tak fayda hai.`), look, { sources: [MONEY], facts: r });
    }
    case "spend_plan": {
      if (!call.amount) return unknown(line("कितने रुपये का माल मंगाना है?", "Kitne rupaye ka maal mangana hai?"));
      const look: Look = { place: "aage/money", mark: "Itne paise mein kya mangaun?", fill: { budget: call.amount } };
      if (!shop.model) return unknown(line("अंदाज़े के लिए सात दिन की बिक्री चाहिए। तब तक नहीं बता सकती।", "Andaaze ke liye 7 din ki bikri chahiye. Tab tak nahi bata sakti."));
      const b = basket(shop, call.amount);
      if (!b.buys.length) return say(line("इतने पैसे में दस दिन के लिए कुछ लेना ज़रूरी नहीं है।", "Itne paise mein 10 din ke liye kuch lena zaroori nahi hai."), look);
      const top = b.buys.slice(0, 3);
      return say(line(T`${J(top.map((x) => T`${hindiName(products.find((q) => q.id === x.productId)!)} ${x.pieces}`))} लीजिए। करीब ${Math.round(b.earns)} रुपये की कमाई का अंदाज़ा है।`, `${top.map((x) => `${x.item} ${x.pieces}`).join(", ")} lijiye. Kareeb ${rs(Math.round(b.earns))} ki kamai ka andaaza hai.`), look, { sources: [MONEY, GUESS], facts: b, lit: top[0].productId });
    }
    case "credit_check": {
      const look: Look = { place: "aage/people", mark: "Naya udhaar doon ya nahi?" };
      const all = creditCheck(shop);
      const c = call.customer ? all.map((x) => ({ x, s: closeness(call.customer!, x.customer) })).filter((x) => x.s >= 0.75).sort((a, b) => b.s - a.s)[0]?.x : null;
      if (call.customer && !c) return say(line(T`${call.customer} का कोई पुराना उधार नहीं लिखा है।`, `${call.customer} ka koi purana udhaar nahi likha hai.`), look);
      if (!c) { const risky = all.filter((x) => x.flag !== "ok"); return say(risky.length ? line(T`इनसे पहले पुराना लीजिए: ${J(risky.slice(0, 3).map((x) => x.customer))}।`, `Inse pehle purana lijiye: ${risky.slice(0, 3).map((x) => x.customer).join(", ")}.`) : line("किसी का उधार ज़्यादा पुराना नहीं है।", "Kisi ka udhaar zyada purana nahi hai."), look, { facts: risky }); }
      const fact = line(T`${c.customer} पर ${c.amount} रुपये ${c.days} दिन से बाकी हैं।`, `${c.customer} par ${rs(c.amount)} ${c.days} din se baaki hain.`);
      const do_ = c.flag === "stop" ? line("पहले पुराना लीजिए।", "Pehle purana lijiye.") : c.flag === "watch" ? line("ध्यान से दीजिए।", "Dhyaan se dijiye.") : line("दे सकते हैं।", "De sakte hain.");
      return say(line(J([fact.hi, do_.hi], " "), `${fact.show} ${do_.show}`), look, { facts: c, sources: [{ id: `khata-${c.customer}`, label: `${c.customer} ka khata` }] });
    }
    case "count_list": {
      const list = countToday(shop).slice(0, 5);
      const look: Look = { place: "aage/goods", mark: "Aaj yeh paanch gin lijiye" };
      return list.length ? say(line("ठीक है, एक एक करके पूछती हूं।", "Theek hai, ek ek karke poochhti hoon."), look, { action: { do: "count_round", list: list.map((c) => ({ productId: c.productId, item: c.item, expected: c.expected })) } }) : say(line("आज सब गिना हुआ है।", "Aaj sab gina hua hai."), look);
    }
    case "set_price": {
      if (!p) return which;
      if (!call.amount) return unknown(line(T`${hindiName(p)} का नया दाम कितना?`, `${p.name} ka naya daam kitna?`));
      return propose(line(T`${hindiName(p)} का दाम ${call.amount} रुपये। लिख दूं?`, `${p.name} ka daam ${rs(call.amount)}. Likh doon?`), { do: "set_price", productId: p.id, item: p.name, price: call.amount }, null);
    }
    case "cash_in_hand": return call.amount === null ? unknown(line("अभी हाथ में कितने रुपये हैं?", "Abhi haath mein kitne rupaye hain?")) : propose(line(T`हाथ में ${call.amount} रुपये। लिख दूं?`, `Haath mein ${rs(call.amount)}. Likh doon?`), { do: "cash_in_hand", amount: call.amount }, { place: "aage/money", mark: "Do hafte ka paisa" });
    case "drawer": {
      const day = today(book, dayOf(shop.now));
      const last = book.cash?.find((c) => dayOf(c.at) !== dayOf(shop.now));
      const expected = Math.round(((last?.counted ?? 0) + day.expectedCash) * 100) / 100;
      if (call.amount === null) return unknown(line(T`हिसाब से गल्ले में ${expected} रुपये होने चाहिए। आपने कितने गिने?`, `Hisaab se galle mein ${rs(expected)} hone chahiye. Aapne kitne gine?`));
      const gap = Math.round((call.amount - expected) * 100) / 100;
      return propose(!gap ? line(T`${call.amount} रुपये, हिसाब बराबर है। लिख दूं?`, `${rs(call.amount)}, hisaab barabar hai. Likh doon?`)
        : gap < 0 ? line(T`होने चाहिए ${expected}, गिने ${call.amount}। ${-gap} रुपये कम हैं। लिख दूं?`, `Hone chahiye ${rs(expected)}, gine ${rs(call.amount)}. ${rs(-gap)} kam hain. Likh doon?`)
        : line(T`होने चाहिए ${expected}, गिने ${call.amount}। ${gap} रुपये ज़्यादा हैं। लिख दूं?`, `Hone chahiye ${rs(expected)}, gine ${rs(call.amount)}. ${rs(gap)} zyada hain. Likh doon?`), { do: "drawer", expected, counted: call.amount }, null);
    }
    case "paid_supplier": {
      const due = dues(book).map((d) => ({ d, s: call.supplier ? Math.max(closeness(call.supplier, d.supplier), closeness(call.supplier, d.supplier.split(" ")[0])) : 0 })).filter((x) => x.s >= 0.75).sort((a, b) => b.s - a.s)[0]?.d;
      if (!due) return unknown(call.supplier ? line(T`${call.supplier} का कुछ बाकी नहीं लिखा है।`, `${call.supplier} ka kuch baaki nahi likha hai.`) : line("किस सप्लायर को दिए?", "Kis supplier ko diye?"));
      // Bills are settled whole. A part payment that fits no bill is asked about, never guessed.
      const amounts = due.deliveries.map((d) => ({ d, left: Math.max(0, Math.round((d.agreed - book.payments.filter((x) => x.deliveryId === d.id).reduce((n, x) => n + x.amount, 0)) * 100) / 100) }));
      const pick = call.amount === null || call.amount === due.amount ? amounts : amounts.filter((a) => a.left === call.amount).slice(0, 1);
      if (!pick.length) return unknown(line(T`${due.supplier} के कुल ${due.amount} रुपये बाकी हैं। पूरा दिया या एक बिल का?`, `${due.supplier} ke kul ${rs(due.amount)} baaki hain. Poora diya ya ek bill ka?`));
      const sum = Math.round(pick.reduce((n, a) => n + a.left, 0) * 100) / 100;
      return propose(line(T`${due.supplier} को ${sum} रुपये दे दिए। लिख दूं?`, `${due.supplier} ko ${rs(sum)} de diye. Likh doon?`), { do: "paid_supplier", supplier: due.supplier, deliveries: pick.map((a) => a.d.id) }, null);
    }
    case "deal": {
      const item = p?.name ?? call.item ?? first?.item;
      if (!item) return which;
      const known = suppliersOf(book).map((s) => ({ s, n: Math.max(closeness(call.supplier ?? "", s), closeness(call.supplier ?? "", s.split(" ")[0])) })).sort((a, b) => b.n - a.n)[0];
      const supplier = !call.supplier ? null : known && known.n >= 0.75 ? known.s : call.supplier;
      if (!supplier) return unknown(line("किस सप्लायर ने बोला?", "Kis supplier ne bola?"));
      const offer = /(\d+)\s*(?:\+|par|plus)\s*(\d+)/i.exec(call.query ?? "");
      const deal = { supplier, productId: p?.id ?? null, item, rate: call.amount || null, unit: measureOfItem(book, p?.id ?? null, item), buy: offer ? Number(offer[1]) || null : null, free: offer ? Number(offer[2]) || null : null, ordered: first?.pieces || null };
      if (deal.rate === null && !deal.buy && deal.ordered === null) return unknown(line("क्या रेट बोला?", "Kya rate bola?"));
      const said = terms(deal);
      return propose(line(T`${supplier}, ${p ? hindiName(p) : item}: ${said.hi}। लिख लूं?`, `${supplier}, ${item}: ${said.show}. Likh loon?`), { do: "deal", deal }, { place: "bahi/supplier", mark: "deals" });
    }
    case "deals": {
      const look: Look = { place: "bahi/supplier", mark: "deals" };
      const list = openDeals(book).filter((d) => (!call.supplier || Math.max(closeness(call.supplier, d.supplier), closeness(call.supplier, d.supplier.split(" ")[0])) >= 0.75) && (!p || d.productId === p.id));
      if (!list.length) return say(line("ऐसी कोई बात नहीं लिखी है। सप्लायर जो बोले, मुझे बता दीजिए।", "Aisi koi baat nahi likhi hai. Supplier jo bole, mujhe bata dijiye."), look, { facts: { found: false } });
      const told = list.slice(0, 3).map((d) => { const it = products.find((x) => x.id === d.productId); const w = terms(d); return line(T`${d.supplier} ने ${D(d.at.slice(0, 10))} को बोला था: ${it ? hindiName(it) : d.item}, ${w.hi}।`, `${d.supplier} ne ${d.at.slice(0, 10)} ko bola tha: ${d.item}, ${w.show}.`); });
      return say(line(J(told.map((x) => x.hi), " "), told.map((x) => x.show).join(" ")), look, { facts: list.slice(0, 6).map(({ supplier, item, rate, buy, free, ordered, at }) => ({ supplier, item, rate, buy, free, ordered, on: at.slice(0, 10) })), sources: [{ id: "deals", label: "Jo tay hua" }] });
    }
    case "claim": {
      if (!p) return which;
      const pieces = call.amount ?? first?.pieces ?? 0;
      const from = broughtBy(book, p.id);
      if (!from) return unknown(line(T`${hindiName(p)} का कोई बिल नहीं है।`, `${p.name} ka koi bill nahi hai.`));
      if (!(pieces > 0) || !Number.isInteger(pieces)) return unknown(line(T`${hindiName(p)} कितने?`, `${p.name} kitne?`));
      const cost = costAt(book, p.id, shop.now.toISOString());
      return propose(line(T`${from.supplier} से ${hindiName(p)} ${pieces} का क्लेम। लिख दूं?`, `${from.supplier} se ${p.name} ${pieces} ka claim. Likh doon?`), { do: "claim", supplier: from.supplier, productId: p.id, item: p.name, pieces, rupees: cost === null ? null : Math.round(cost * pieces * 100) / 100, kind: call.query === "expiry" ? "expiry" : call.query === "free" ? "free" : "damage" }, { place: "aage/goods", mark: "Supplier se wapas lena hai" });
    }
    case "claim_days": {
      const supplier = suppliersOf(book).find((s) => call.supplier && Math.max(closeness(call.supplier, s), closeness(call.supplier, s.split(" ")[0])) >= 0.75);
      const days = Math.round(call.amount ?? 0);
      if (!supplier) return unknown(line("कौन सा सप्लायर?", "Kaun sa supplier?"));
      if (days < 1 || days > 90) return unknown(line("कितने दिन में बताना होता है?", "Kitne din mein batana hota hai?"));
      return propose(line(T`${supplier} को खराब माल ${days} दिन के अंदर बताना है। लिख लूं?`, `${supplier} ko kharab maal ${days} din ke andar batana hai. Likh loon?`), { do: "claim_days", supplier, days }, { place: "aage/goods", mark: "Supplier se wapas lena hai" });
    }
    case "upi_arrived": {
      const look: Look = { place: "aage/money", mark: "UPI aaya ya nahi?" };
      const list = unconfirmed(shop);
      if (!list.length) return say(line("सब यूपीआई बिक्री पक्की है।", "Sab UPI bikri pakki hai."), look);
      const sum = Math.round(list.reduce((n, s) => n + saleTotal(s), 0) * 100) / 100;
      return propose(line(T`${list.length} यूपीआई, कुल ${sum} रुपये। क्या बैंक ऐप या साउंड बॉक्स पर आ गए?`, `${list.length} UPI, kul ${rs(sum)}. Kya bank app ya sound box par aa gaye?`), { do: "upi_arrived", ids: list.map((s) => s.id) }, look);
    }
    case "paper": {
      const until = toDate(call.date);
      if (!call.query || !until) return unknown(line("कौन सा कागज़, और किस तारीख़ तक?", "Kaun sa kaagaz, aur kis tareekh tak?"));
      return propose(line(T`${call.query}, ${D(until)} तक। लिख दूं?`, `${call.query}, ${until} tak. Likh doon?`), { do: "paper", name: call.query.slice(0, 40), until }, { place: "aage/papers", mark: "Licence aur kaante ki tareekh" });
    }
    case "order_given": {
      const open = (shop.orders ?? []).filter((o) => !book.closed?.includes(o.id));
      const o = call.customer ? open.find((x) => closeness(call.customer!, x.body.name) >= 0.75) : open.length === 1 ? open[0] : null;
      if (!o) return unknown(open.length ? line("किस ग्राहक का ऑर्डर?", "Kis grahak ka order?") : line("किसी ग्राहक का ऑर्डर बाकी नहीं है।", "Kisi grahak ka order baaki nahi hai."));
      return propose(line(T`${o.body.name} का ऑर्डर दे दिया। लिख दूं?`, `${o.body.name} ka order de diya. Likh doon?`), { do: "order_given", id: o.id }, null);
    }
    case "missed": {
      const name = p ? { hi: hindiName(p), show: p.name } : call.item ? { hi: call.item, show: call.item } : null;
      if (!name) return which;
      const since = Date.parse(shop.now.toISOString()) - 7 * 86_400_000;
      const n = (book.missed ?? []).filter((m) => (p ? m.productId === p.id : closeness(m.item, name.show) >= 0.85) && Date.parse(m.at) >= since).length + 1;
      return propose(line(T`${name.hi} मांगा गया, नहीं मिला। हफ़्ते में ${n} बार। लिख दूं?`, `${name.show} maanga gaya, nahi mila. Hafte mein ${n} baar. Likh doon?`), { do: "missed", productId: p?.id ?? null, item: name.show.slice(0, 60) }, null);
    }
    default: return null;
  }
}

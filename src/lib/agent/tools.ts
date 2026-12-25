import { matchProduct, closeness } from "@/lib/engine/match";
import { D, J, N, T } from "@/lib/i18n/say";
import type { Product } from "@/lib/engine/types";
import { daysLeft, orderSize, type Forecaster } from "@/lib/ml/forecast";
import { answer, type Plan } from "@/lib/shop/ask";
import type { Book } from "@/lib/shop/book";
import { brief } from "@/lib/shop/brief";
import { atRisk, expiring, toDate } from "@/lib/shop/expiry";
import { margins, profit } from "@/lib/shop/profit";
import { dayReport, reportLine } from "@/lib/shop/report";
import { cashAhead, eventPlans, payFirst, slow } from "@/lib/shop/ahead";
import { advise } from "@/lib/shop/advice";
import { canClaim, lastDay, openClaims } from "@/lib/shop/care";
import type { CustomerOrder, Post } from "@/lib/shop/inbox";
import { doing } from "./doing";
import { GUIDE } from "./guide";
import { walk } from "./screens";
import type { Feedback, Kind } from "@/lib/shop/feedback";
import { accounts, dayOf, saleTotal, stock, today } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import { PLACES, type Action, type Call, type Found, type Panel, type Source } from "./types";

export interface Shop { book: Book; feedback: Feedback[]; products: Product[]; model: Forecaster | null; now: Date; waiting: number; orders?: Post<CustomerOrder>[] }
export interface Note { id: string; label: string; text: string }

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const HI = /[\u0900-\u097F]/;
export const hindiName = (p: Product) => N(p.aliases.find((a) => HI.test(a)) ?? p.name, p.name);
const PLAN: Record<string, Plan["tool"]> = { dues: "dues", last_rate: "last_rate", last_delivery: "last_delivery", problems: "problems" };

const LABEL: Record<Kind, string> = { damaged: "Kharab ya phata maal", expired: "Purana maal", not_found: "Maal nahi mila", price: "Daam ki baat", praise: "Tareef", other: "Aur baat" };

/** Everything written in words: complaints and bill problems. The label in front makes search by meaning much sharper. */
export const notes = (shop: Shop): Note[] => [
  ...shop.feedback.map((f) => ({ id: f.id, label: `Grahak, ${dayOf(f.at)}`, text: `${LABEL[f.kind]}: ${f.text}` })),
  ...shop.book.deliveries.flatMap((d) => d.issues.map((i, n) => ({ id: `${d.id}#${n}`, label: `Bill ${d.billNumber ?? d.supplier}`, text: `Delivery mein farak: ${d.supplier}, ${i.item} ${i.kind === "short" ? `${i.missing} kam nikla` : i.kind === "rate_up" ? "rate badha" : i.kind === "rate_deal" ? "tay rate se zyada" : i.kind === "free_deal" ? "bola hua free nahi aaya" : i.kind === "hand_back" ? "wapas kiya" : i.kind === "old_claim" ? "pehle ka baaki ghataya" : "bill mein sawaal"}` }))),
];

export interface Outlook { productId: string; item: string; pieces: number; days: number | null; week: number; order: number }
/** Stock on record against the forecast, soonest to run out first. */
export function outlook(shop: Shop): Outlook[] {
  return stock(shop.book, shop.products).flatMap((s) => {
    const f = shop.model?.forecast(s.productId, 14);
    const week = shop.model?.forecast(s.productId);
    if (!f || !week) return [];
    const done = shop.book.finished.some((x) => x.productId === s.productId) && !s.pieces;
    return [{ productId: s.productId, item: s.item, pieces: s.pieces, days: done ? 0 : daysLeft(s.pieces, f.daily), week: Math.round(week.total), order: orderSize(s.pieces, week.upper, shop.products.find((p) => p.id === s.productId)?.packSize) }];
  }).sort((a, b) => (a.days ?? 99) - (b.days ?? 99));
}

const none = (tool: Call["tool"], say: Line = { hi: "मेरे पास इसका हिसाब नहीं है।", show: "Mere paas iska hisaab nahi hai." }): Found => ({ tool, say, facts: { found: false }, sources: [], panel: null, lit: null, action: null });

export async function runTool(call: Call, shop: Shop, similar?: (query: string, notes: Note[]) => Promise<Note[]>, guide?: (query: string) => Promise<string | null>): Promise<Found> {
  if (call.tool === "show_screen") {
    const to = PLACES.find((x) => x === call.query);
    const stops = to ? await walk(to, shop) : [];
    return stops.length ? { tool: call.tool, say: stops[0].say, facts: {}, sources: [], panel: null, lit: null, action: { do: "walk", stops } } : none(call.tool, { hi: "कौन सी स्क्रीन खोलूं?", show: "Kaun si screen kholoon?" });
  }
  return doing(call, shop) ?? look(call, shop, similar, guide);
}

async function look(call: Call, shop: Shop, similar?: (query: string, notes: Note[]) => Promise<Note[]>, guide?: (query: string) => Promise<string | null>): Promise<Found> {
  const { book, products } = shop;
  const { tool } = call;
  const product = call.item ? matchProduct(call.item, products).product : null;
  const bill = (id: string): Source => { const d = book.deliveries.find((x) => x.id === id); return { id, label: d ? `Bill ${d.billNumber ?? d.supplier}` : id }; };
  const found = (say: Line, facts: unknown, panel: Panel | null, sources: Source[] = [], action: Action | null = null, lit = product?.id ?? null): Found => ({ tool, say, facts, sources, panel, lit, action });
  const lost = (what: string) => none(tool, { hi: T`${what} मेरी बही में नहीं मिला।`, show: `${what} meri bahi mein nahi mila.` });
  if (call.item && !product && tool !== "search_notes") return lost(call.item);

  if (PLAN[tool]) {
    const a = answer({ tool: PLAN[tool], supplier: call.supplier, item: call.item }, book, products);
    return found({ hi: a.hi, show: a.show }, { answer: a.show }, tool === "dues" ? "dues" : tool === "last_rate" ? "stock" : "suppliers", a.sources.map(bill));
  }
  switch (tool) {
    case "stock": {
      const all = stock(book, products);
      if (product) {
        const s = all.find((x) => x.productId === product.id);
        if (!s) return none(tool, { hi: T`${hindiName(product)} की गिनती अभी नहीं हुई है।`, show: `${product.name} ki ginti abhi nahi hui hai.` });
        return found({ hi: T`हिसाब से ${hindiName(product)} ${s.pieces} बचे हैं।`, show: `Hisaab se ${s.item} ${s.pieces} bache hain.` }, s, "stock", [{ id: `shelf-${s.productId}`, label: `Shelf ginti ${dayOf(s.countedAt)}` }]);
      }
      const low = all.filter((s) => s.pieces < 10);
      return found({ hi: low.length ? T`सबसे कम: ${J(low.map((s) => T`${hindiName(products.find((p) => p.id === s.productId)!)} ${s.pieces}`))}।` : "अभी सब माल दस से ऊपर है।", show: low.length ? `Sabse kam: ${low.map((s) => `${s.item} ${s.pieces}`).join(", ")}.` : "Abhi sab maal 10 se upar hai." }, all, "stock", all.slice(0, 1).map((s) => ({ id: "shelf", label: `Shelf ginti ${dayOf(s.countedAt)}` })));
    }
    case "forecast":
    case "order_plan": {
      const all = outlook(shop);
      if (!all.length && book.own && !shop.model) return none(tool, { hi: "अंदाज़े के लिए सात दिन की बिक्री चाहिए। तब तक नहीं बता सकती।", show: "Andaaze ke liye 7 din ki bikri chahiye. Tab tak nahi bata sakti." });
      if (!all.length) return none(tool);
      const src = [{ id: "forecast", label: "Bikri ka andaaza (sample)" }];
      if (product) {
        const o = all.find((x) => x.productId === product.id);
        if (!o) return none(tool);
        const when = o.days === null ? ["दो हफ़्ते चल जाएगा", "do hafte chal jayega"] : o.days === 0 ? ["आज ख़त्म हो सकता है", "aaj khatam ho sakta hai"] : [T`करीब ${o.days} दिन चलेगा`, `kareeb ${o.days} din chalega`];
        const buy = o.order ? { hi: T` ${o.order} मंगा लीजिए।`, show: ` ${o.order} manga lijiye.` } : { hi: "", show: "" };
        return found({ hi: T`अंदाज़ा है, ${hindiName(product)} ${when[0]}।${buy.hi}`, show: `Andaaza hai, ${product.name} ${when[1]}.${buy.show}` }, o, tool === "order_plan" ? "orders" : "stock", src);
      }
      const soon = all.filter((o) => o.order > 0).slice(0, 3);
      const name = (o: Outlook) => hindiName(products.find((p) => p.id === o.productId)!);
      return found({ hi: soon.length ? T`पहले यह मंगाइए: ${J(soon.map((o) => T`${name(o)} ${o.order}`))}।` : "इस हफ़्ते का माल काफ़ी है।", show: soon.length ? `Pehle yeh mangaiye: ${soon.map((o) => `${o.item} ${o.order}`).join(", ")}.` : "Is hafte ka maal kaafi hai." }, all, "orders", src, null, soon[0]?.productId ?? null);
    }
    case "sales": {
      const day = (back: number) => dayOf(new Date(shop.now.getTime() - back * 86_400_000));
      const days = call.period === "week" ? [0, 1, 2, 3, 4, 5, 6].map(day) : [day(call.period === "yesterday" ? 1 : 0)];
      const list = (book.sales ?? []).filter((s) => days.includes(dayOf(s.at)));
      const label = call.period === "week" ? ["सात दिन में", "Saat din mein"] : call.period === "yesterday" ? ["कल", "Kal"] : ["आज", "Aaj"];
      if (!list.length) return found({ hi: T`${label[0]} कोई बिक्री नहीं लिखी गई।`, show: `${label[1]} koi bikri nahi likhi gayi.` }, { total: 0, sales: 0 }, "sales");
      const src = [{ id: `sales-${days[0]}`, label: `${list.length} likhi hui bikri` }];
      if (product) {
        const n = list.flatMap((s) => s.lines).filter((l) => l.productId === product.id).reduce((a, l) => a + l.pieces, 0);
        return found({ hi: T`${label[0]} ${hindiName(product)} ${n} बिके।`, show: `${label[1]} ${product.name} ${n} bike.` }, { item: product.name, pieces: n }, "sales", src);
      }
      const total = list.reduce((n, s) => n + Math.round(saleTotal(s) * 100), 0) / 100;
      const split = call.period === "week" || call.period === "yesterday" ? null : today(book, days[0]);
      return found({ hi: T`${label[0]} ${total} रुपये की बिक्री लिखी है।${split ? T` नकद ${split.cash}, यूपीआई ${split.upi}, उधार ${split.khata}।` : ""}`, show: `${label[1]} ${rs(total)} ki bikri likhi hai.${split ? ` Cash ${rs(split.cash)}, UPI ${rs(split.upi)}, udhaar ${rs(split.khata)}.` : ""}` }, { total, count: list.length, ...split }, "sales", src);
    }
    case "khata": {
      const all = accounts(book);
      if (call.customer) {
        const best = all.map((a) => ({ a, s: closeness(call.customer!, a.customer) })).sort((x, y) => y.s - x.s)[0];
        if (!best || best.s < 0.75) return none(tool, { hi: T`${call.customer} का कोई उधार नहीं लिखा है।`, show: `${call.customer} ka koi udhaar nahi likha hai.` });
        const { a } = best;
        return found({ hi: T`${a.customer} पर ${a.amount} रुपये बाकी हैं।`, show: `${a.customer} par ${rs(a.amount)} baaki hain.` }, { customer: a.customer, amount: a.amount, since: dayOf(a.since) }, "khata", [{ id: `khata-${a.customer}`, label: `${a.customer} ka khata, ${a.entries.length} entry` }]);
      }
      if (!all.length) return found({ hi: "किसी ग्राहक पर उधार नहीं है।", show: "Kisi grahak par udhaar nahi hai." }, { total: 0 }, "khata");
      const total = all.reduce((n, a) => n + Math.round(a.amount * 100), 0) / 100;
      return found({ hi: T`कुल ${total} रुपये उधार है। सबसे ज़्यादा ${all[0].customer}, ${all[0].amount} रुपये।`, show: `Kul ${rs(total)} udhaar hai. Sabse zyada ${all[0].customer}, ${rs(all[0].amount)}.` }, { total, customers: all.map((a) => ({ customer: a.customer, amount: a.amount })) }, "khata", all.slice(0, 3).map((a) => ({ id: `khata-${a.customer}`, label: `${a.customer} ka khata` })));
    }
    case "search_notes": {
      const query = call.query ?? call.item ?? "";
      const all = notes(shop);
      const hits = similar ? await similar(query, all) : all.filter((n) => closeness(query, n.text) >= 0.6).slice(0, 4);
      if (!hits.length) return none(tool);
      return found({ hi: T`${hits.length} बात मिली। ${hits[0].text}`, show: `${hits.length} baat mili. ${hits[0].text}` }, hits, "customers", hits.map(({ id, label }) => ({ id, label })), null, null);
    }
    case "profit": {
      const back = call.period === "week" ? [0, 1, 2, 3, 4, 5, 6] : [call.period === "yesterday" ? 1 : 0];
      const p = profit(book, back.map((n) => dayOf(new Date(shop.now.getTime() - n * 86_400_000))), product?.id);
      const m = margins(book, products);
      const src = [{ id: "bills", label: "Supplier ke bill" }];
      if (product && !call.period) {
        const one = m.find((x) => x.productId === product.id);
        if (!one) return none(tool, { hi: T`${hindiName(product)} का खरीद भाव किसी बिल में नहीं है।`, show: `${product.name} ka khareed bhaav kisi bill mein nahi hai.` });
        return found({ hi: T`एक ${hindiName(product)} पर ${one.margin} रुपये बचते हैं। खरीद ${one.cost}, बिक्री ${one.price}।`, show: `Ek ${product.name} par ${rs(one.margin)} bachte hain. Khareed ${rs(one.cost)}, bikri ${rs(one.price)}.` }, one, "profit", src);
      }
      const label = call.period === "week" ? ["सात दिन में", "Saat din mein"] : call.period === "yesterday" ? ["कल", "Kal"] : ["आज", "Aaj"];
      if (!p.covered) return found({ hi: T`${label[0]} मुनाफ़ा नहीं बता सकती, कोई बिक्री नहीं लिखी गई।`, show: `${label[1]} munafa nahi bata sakti, koi bikri nahi likhi gayi.` }, { profit: null }, "profit");
      return found({ hi: T`${label[0]} माल पर ${p.profit} रुपये मुनाफ़ा हुआ।`, show: `${label[1]} maal par ${rs(p.profit)} munafa hua.${p.unknown.length ? ` ${p.unknown.join(", ")} ka bill nahi hai.` : ""}` }, { ...p, worst: m[0] ?? null }, "profit", src);
    }
    case "expiry": {
      const all = expiring(book, products, shop.model, shop.now).filter((e) => !product || e.productId === product.id);
      if (!all.length) return none(tool, product ? { hi: T`${hindiName(product)} की तारीख़ नहीं लिखी है।`, show: `${product.name} ki tareekh nahi likhi hai.` } : { hi: "किसी माल की तारीख़ नहीं लिखी है।", show: "Kisi maal ki tareekh nahi likhi hai." });
      const e = (product ? null : atRisk(all)[0]) ?? all[0];
      const name = hindiName(products.find((p) => p.id === e.productId)!);
      const src = [{ id: `lot-${e.id}`, label: "Likhi hui tareekh" }];
      if (e.days < 0) return found({ hi: T`${name} की तारीख़ निकल चुकी है। शेल्फ से हटा दीजिए।`, show: `${e.item} ki tareekh nikal chuki hai. Shelf se hata dijiye.` }, all, "expiry", src, null, e.productId);
      return found(e.left && e.days <= 30
        ? { hi: T`${name} की तारीख़ ${D(e.date)} है। अंदाज़ा है ${e.left} बच जाएंगे।`, show: `${e.item} ki tareekh ${e.date} hai. Andaaza hai ${e.left} bach jayenge.` }
        : { hi: T`${name} की तारीख़ ${D(e.date)} है।`, show: `${e.item} ki tareekh ${e.date} hai.` }, all, "expiry", src, null, e.productId);
    }
    case "customer_orders": {
      const open = (shop.orders ?? []).filter((o) => !book.closed?.includes(o.id));
      if (!open.length) return found({ hi: "किसी ग्राहक का ऑर्डर बाकी नहीं है।", show: "Kisi grahak ka order baaki nahi hai." }, { orders: 0 }, "requests");
      const first = open.at(-1)!;
      return found({ hi: T`${open.length} ऑर्डर बाकी हैं। पहले ${first.body.name} का, ${first.body.lines.length} चीज़ें।`, show: `${open.length} order baaki hain. Pehle ${first.body.name} ka, ${first.body.lines.length} cheezein.` }, open.map((o) => o.body), "requests", open.slice(0, 3).map((o) => ({ id: o.id, label: `${o.body.name} ka order` })));
    }
    case "day_report": {
      const r = dayReport(shop);
      return found(reportLine(r, (item) => { const p = products.find((x) => x.name === item); return p ? hindiName(p) : item; }), r, "report", [{ id: `day-${r.day}`, label: "Aaj ki likhi hui entry" }]);
    }
    case "note_expiry": {
      const p = product ?? (call.lines[0] ? matchProduct(call.lines[0].item, products).product : null);
      const date = toDate(call.date);
      if (!p || !date) return none(tool, { hi: "कौन सा माल, और कौन सी तारीख़?", show: "Kaun sa maal, aur kaun si tareekh?" });
      const pieces = call.lines[0]?.pieces || null;
      return found({ hi: T`${hindiName(p)} की तारीख़ ${D(date)}। लिख दूं?`, show: `${p.name} ki tareekh ${date}. Likh doon?` }, { date }, "expiry", [], { do: "note_expiry", productId: p.id, date, pieces }, p.id);
    }
    case "brief": {
      const line = brief(book, shop.feedback, shop.waiting, products, shop.now);
      return found(line, { brief: line.show }, null);
    }
    case "sell": {
      const lines = (call.lines.length ? call.lines : call.item ? [{ item: call.item, pieces: 1 }] : []).map((l) => ({ p: matchProduct(l.item, products).product, ...l }));
      if (!lines.length) return none(tool, { hi: "क्या बिका और कितना?", show: "Kya bika aur kitna?" });
      const bad = lines.find((l) => !l.p || !l.p.price || l.pieces <= 0 || !Number.isInteger(l.pieces));
      if (bad) return bad.p ? none(tool, { hi: T`${hindiName(bad.p)} कितने?`, show: `${bad.p.name} kitne?` }) : lost(bad.item);
      const pay = call.customer ? "khata" : call.pay ?? "cash";
      if (pay === "khata" && !call.customer) return none(tool, { hi: "किसके खाते में लिखूं?", show: "Kiske khaate mein likhoon?" });
      const clean = lines.map((l) => ({ productId: l.p!.id, item: l.p!.name, pieces: l.pieces, price: l.p!.price! }));
      const total = saleTotal({ lines: clean });
      // The owner says what was handed over; the change is worked out here, never by a model.
      const over = pay === "cash" && call.amount !== null ? Math.round((call.amount - total) * 100) / 100 : null;
      const back = over === null || over === 0 ? { hi: "", show: "" } : over > 0 ? { hi: T` ${over} वापस दीजिए।`, show: ` ${rs(over)} wapas dijiye.` } : { hi: T` ${-over} रुपये और लीजिए।`, show: ` ${rs(-over)} aur lijiye.` };
      const how = pay === "khata" ? { hi: T`${call.customer} के खाते में`, show: `${call.customer} ke khaate mein` } : pay === "upi" ? { hi: "यूपीआई", show: "UPI" } : { hi: "नकद", show: "cash" };
      return found({ hi: T`${J(lines.map((l) => T`${hindiName(l.p!)} ${l.pieces}`))}। ${total} रुपये, ${how.hi}।${back.hi} लिख दूं?`, show: `${clean.map((l) => `${l.item} × ${l.pieces}`).join(", ")}. ${rs(total)}, ${how.show}.${back.show} Likh doon?` }, { total }, "sales", [], { do: "sell", lines: clean, pay, customer: call.customer, total }, clean[0].productId);
    }
    case "credit": {
      if (!call.customer) return none(tool, { hi: "किस ग्राहक का?", show: "Kis grahak ka?" });
      if (!call.amount || !call.direction) return none(tool, { hi: "कितने रुपये? लिए या दिए?", show: "Kitne rupaye? Liye ya diye?" });
      // Use the name already in the book when it is the same person.
      const known = accounts(book).find((a) => closeness(call.customer!, a.customer) >= 0.85)?.customer ?? call.customer;
      const paid = call.direction === "paid";
      return found(paid ? { hi: T`${known} ने ${call.amount} रुपये लौटाए। लिख दूं?`, show: `${known} ne ${rs(call.amount)} lautaye. Likh doon?` } : { hi: T`${known} के खाते में ${call.amount} रुपये उधार। लिख दूं?`, show: `${known} ke khaate mein ${rs(call.amount)} udhaar. Likh doon?` }, {}, "khata", [], { do: "credit", customer: known, amount: paid ? -call.amount : call.amount });
    }
    case "finished":
      return product ? found({ hi: T`${hindiName(product)} ख़त्म लिख दूं?`, show: `${product.name} khatam likh doon?` }, {}, "stock", [], { do: "finished", productId: product.id }) : none(tool, { hi: "क्या ख़त्म हुआ?", show: "Kya khatam hua?" });
    case "shelf_count": {
      const n = call.lines[0]?.pieces ?? call.amount;
      const p = product ?? (call.lines[0] ? matchProduct(call.lines[0].item, products).product : null);
      return p && n !== null && Number.isInteger(n) ? found({ hi: T`शेल्फ पर ${hindiName(p)} ${n}। लिख दूं?`, show: `Shelf par ${p.name} ${n}. Likh doon?` }, {}, "stock", [], { do: "shelf_count", productId: p.id, pieces: n }, p.id) : none(tool, { hi: "कौन सा माल, और कितने?", show: "Kaun sa maal, aur kitne?" });
    }
    case "how_to": {
      const id = await guide?.(call.query ?? "");
      const g = GUIDE.find((x) => x.id === id);
      return g ? found({ hi: g.hi, show: g.show }, { answer: g.show }, null, [{ id: `guide-${g.id}`, label: g.source ? `${g.title}: ${g.source}` : g.title }]) : none(tool);
    }
    case "events": {
      const all = eventPlans(shop, 45);
      const next = all.find((e) => !e.long && e.items.some((i) => i.order > 0)) ?? all.find((e) => !e.long) ?? all[0];
      if (!next) return found({ hi: "डेढ़ महीने में कोई बड़ा त्योहार नहीं लिखा है।", show: "Dedh mahine mein koi bada tyohaar nahi likha hai." }, { events: 0 }, null);
      const buy = next.items.filter((i) => i.order > 0).slice(0, 3);
      const src = [{ id: `event-${next.event.id}`, label: `${next.event.name}, ${next.event.start}` }];
      const when = next.days <= 0 ? { hi: T`${next.event.name_hi} अभी चल रहा है।`, show: `${next.event.name} abhi chal raha hai.` } : { hi: T`${next.event.name_hi} ${next.days} दिन में है।`, show: `${next.event.name} ${next.days} din mein hai.` };
      return found(buy.length ? { hi: T`${when.hi} अंदाज़े से ${J(buy.map((i) => T`${hindiName(products.find((p) => p.id === i.productId)!)} ${i.order}`))} मंगाइए।`, show: `${when.show} Andaaze se ${buy.map((i) => `${i.item} ${i.order}`).join(", ")} mangaiye.` } : when,
        all.slice(0, 6).map((e) => ({ name: e.event.name, date: e.event.start, days: e.days, buy: e.items.filter((i) => i.order > 0).map((i) => ({ item: i.item, pieces: i.order })), not_kept: e.missing })), buy.length ? "orders" : null, src, null, buy[0]?.productId ?? null);
    }
    case "advice": {
      const list = advise(shop).slice(0, 3);
      if (!list.length) return found({ hi: "अभी कोई ज़रूरी काम नहीं दिखता।", show: "Abhi koi zaroori kaam nahi dikhta." }, { advice: 0 }, null);
      return found({ hi: J(list.slice(0, 2).map((a) => a.say.hi), " "), show: list.slice(0, 2).map((a) => a.say.show).join(" ") }, list.map((a) => a.say.show), null, [{ id: "advice", label: "Bahi aur andaaza" }]);
    }
    case "money_ahead": {
      const c = cashAhead(shop);
      const first = payFirst(shop)[0];
      if (!c) return none(tool, { hi: "पहले बताइए अभी हाथ में कितना पैसा है। वह आगे का हिसाब पन्ने पर लिख दीजिए।", show: "Pehle bataiye abhi haath mein kitna paisa hai. Woh Aage ka hisaab panne par likh dijiye." });
      const pay = first ? { hi: T` पहले ${first.supplier} को ${first.amount} रुपये दीजिए।`, show: ` Pehle ${first.supplier} ko ${rs(first.amount)} dijiye.` } : { hi: "", show: "" };
      const n = c.short ? Math.round((Date.parse(c.short.day) - Date.parse(dayOf(shop.now))) / 86_400_000) : 0;
      return found(c.short ? { hi: T`अंदाज़ा है, ${n} दिन में ${-c.lowest.left} रुपये तक कम पड़ेंगे।${pay.hi}`, show: `Andaaza hai, ${n} din mein ${rs(-c.lowest.left)} tak kam padenge.${pay.show}` } : { hi: T`अंदाज़ा है, दो हफ़्ते पैसे पूरे पड़ेंगे।${pay.hi}`, show: `Andaaza hai, do hafte paise poore padenge.${pay.show}` }, { lowest: c.lowest, short: c.short, first }, "dues", [{ id: "cash", label: "Haath ka paisa aur andaaza" }]);
    }
    case "slow_stock": {
      const all = slow(shop);
      if (!all.length) return found({ hi: "कोई माल डेढ़ महीने से ज़्यादा का नहीं है।", show: "Koi maal dedh mahine se zyada ka nahi hai." }, { slow: 0 }, "stock", [{ id: "forecast", label: "Bikri ka andaaza" }]);
      const s = all[0];
      return found({ hi: T`${all.length} चीज़ें धीरे बिक रही हैं। सबसे ज़्यादा ${hindiName(products.find((p) => p.id === s.productId)!)}, ${s.spare} फालतू हैं।`, show: `${all.length} cheezein dheere bik rahi hain. Sabse zyada ${s.item}, ${s.spare} faltu hain.` }, all, "stock", [{ id: "forecast", label: "Bikri ka andaaza" }], null, s.productId);
    }
    case "claims": {
      const open = openClaims(book, call.supplier);
      if (open.length) return found({ hi: T`${open.length} क्लेम बाकी हैं। पहला ${open[0].supplier} से, ${open[0].pieces} ${hindiName(products.find((p) => p.id === open[0].productId) ?? { id: "", name: open[0].item, aliases: [], color: "", shape: "box" })}।`, show: `${open.length} claim baaki hain. Pehla ${open[0].supplier} se, ${open[0].pieces} ${open[0].item}.` }, open.map(({ supplier, item, pieces, rupees, kind, state, came }) => ({ supplier, item, pieces, rupees, kind, state, came, lastDay: lastDay(book, { supplier, came }) })), "expiry", [{ id: "claims", label: "Likhe hue claim" }]);
      const can = canClaim(shop)[0];
      return found(can ? { hi: T`कोई क्लेम बाकी नहीं है। पर ${hindiName(products.find((p) => p.id === can.productId)!)} ${can.pieces} के लिए ${can.supplier} से कह सकते हैं।`, show: `Koi claim baaki nahi hai. Par ${can.item} ${can.pieces} ke liye ${can.supplier} se keh sakte hain.` } : { hi: "सप्लायर से कोई क्लेम बाकी नहीं है।", show: "Supplier se koi claim baaki nahi hai." }, { open: 0, can }, "expiry", [{ id: "claims", label: "Likhe hue claim" }]);
    }
    case "automate": return call.job
      ? found({ hi: "ठीक है, शुरू करती हूं।", show: "Theek hai, shuru karti hoon." }, {}, null, [], { do: "run", job: call.job, supplier: call.supplier })
      : found({ hi: "कौन सा काम करूं, चुनिए।", show: "Kaun sa kaam karoon, chuniye." }, {}, "jobs", [], { do: "open", panel: "jobs" });
    case "dashboard": return found({ hi: "यह रहा डैशबोर्ड।", show: "Yeh raha dashboard." }, {}, null, [], { do: "open", panel: "dashboard" });
    case "new_delivery": return found({ hi: "ठीक है, माल गिनते हैं।", show: "Theek hai, maal ginte hain." }, {}, null, [], { do: "open", panel: "delivery" });
    case "count_cash": return found({ hi: "नकद गिनकर बताइए।", show: "Cash ginkar bataiye." }, {}, "cash", [], { do: "open", panel: "cash" });
    case "call_supplier": return found({ hi: "किस सप्लायर को फ़ोन करना है, चुनिए।", show: "Kis supplier ko phone karna hai, chuniye." }, {}, "call", [], { do: "open", panel: "call" });
    default: return found({ hi: "ग्राहकों की बातें यह रहीं।", show: "Grahakon ki baatein yeh rahin." }, {}, "customers", [], { do: "open", panel: "customers" });
  }
}

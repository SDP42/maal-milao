
import { T } from "@/lib/i18n/say";
import { dues, TOLD, type Run } from "@/lib/shop/book";
import { atRisk, expiring } from "@/lib/shop/expiry";
import { margins, profit } from "@/lib/shop/profit";
import { dayReport, reportText } from "@/lib/shop/report";
import { accounts, dayOf, stock, today } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";
import type { Helpers } from "./run";
import { hindiName, outlook, runTool, type Shop } from "./tools";
import type { Write } from "./act";
import { Call, WRITES, type JobId, type Panel } from "./types";

/** Something made ready for a person to send. The app itself never sends a message. */
export interface Ready { label: string; text: string }
export interface Out { say: Line; result: string; panel?: Panel | null; lit?: string | null; ask?: Write | null; ready?: Ready[]; go?: "delivery" }
export interface JobStep { name: string; run: (shop: Shop) => Out | Promise<Out> }
export interface Job { id: JobId | "custom"; name: string; about: string; start: Line; steps: JobStep[] }

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const plain = (hi: string, show: string): Line => ({ hi, show });
/** A step that is one ordinary lookup, so an automation can never say something a question would not. */
const look = (name: string, call: Record<string, unknown>, result?: (shop: Shop) => string): JobStep => ({
  name, run: async (shop) => { const f = await runTool(Call.parse(call), shop); return { say: f.say, result: result?.(shop) ?? f.say.show, panel: f.panel, lit: f.lit }; },
});

const count = (n: number, word: string) => (n ? `${n} ${word}` : "Koi nahi");
const credit = (s: Shop) => rs(accounts(s.book).reduce((n, a) => n + Math.round(a.amount * 100), 0) / 100);
/** No forecast is not the same as nothing to buy. */
const NO_MODEL = "Andaaza nahi hai";
const short = (s: Shop) => (s.model ? count(outlook(s).filter((o) => o.order > 0).length, "mangana hai") : NO_MODEL);
const risky = (s: Shop) => (s.model ? count(atRisk(expiring(s.book, s.products, s.model, s.now)).length, "bach sakta hai") : NO_MODEL);

const closeDay = (): Job => ({
  id: "close_day", name: "Dukaan band karo", about: "Bikri, cash, munafa, udhaar aur kal ka kaam",
  start: plain("ठीक है, दुकान बंद करने का काम शुरू करती हूं।", "Theek hai, dukaan band karne ka kaam shuru karti hoon."),
  steps: [
    look("Aaj ki bikri jodna", { tool: "sales", period: "today" }, (s) => rs(today(s.book, dayOf(s.now)).total)),
    { name: "Galla dekhna", run: ({ book, now }) => {
      const count = book.cash?.find((c) => dayOf(c.at) === dayOf(now));
      const gap = count ? Math.round((count.counted - count.expected) * 100) / 100 : 0;
      if (!count) { const { cash } = today(book, dayOf(now)); return { say: { hi: T`गल्ला अभी नहीं गिना गया। नकद बिक्री ${cash} रुपये लिखी है, गिनकर मिला लीजिए।`, show: `Galla abhi nahi gina gaya. Cash bikri ${rs(cash)} likhi hai, ginkar mila lijiye.` }, result: "Ginna baaki hai", panel: "cash" }; }
      return gap ? { say: { hi: T`गल्ले में ${Math.abs(gap)} रुपये का फ़र्क है।`, show: `Galle mein ${rs(Math.abs(gap))} ka farak hai.` }, result: `${rs(gap)} ka farak`, panel: "cash" } : { say: plain("गल्ला पूरा मिल गया।", "Galla poora mil gaya."), result: "Mil gaya", panel: "cash" };
    } },
    look("Munafa nikaalna", { tool: "profit", period: "today" }, (s) => { const p = profit(s.book, [dayOf(s.now)]); return p.covered ? rs(p.profit) : "Bikri nahi likhi"; }),
    look("Udhaar dekhna", { tool: "khata" }, credit),
    look("Kal ka order dekhna", { tool: "order_plan" }, short),
    { name: "Hisaab taiyar karna", run: (shop) => ({ say: plain("आज का हिसाब तैयार है। भेजना हो तो बटन दबाइए।", "Aaj ka hisaab taiyar hai. Bhejna ho toh button dabaiye."), result: "Taiyar", panel: "report", ready: [{ label: "Aaj ka hisaab", text: reportText(dayReport(shop)) }] }) },
  ],
});

const openDay = (): Job => ({
  id: "open_day", name: "Subah ki shuruaat", about: "Order, dena, shelf aur expiry ek baar mein",
  start: plain("नमस्ते, सुबह का काम देखती हूं।", "Namaste, subah ka kaam dekhti hoon."),
  steps: [look("Grahak ke order dekhna", { tool: "customer_orders" }, (s) => count((s.orders ?? []).filter((o) => !s.book.closed?.includes(o.id)).length, "baaki")), look("Supplier ka dena dekhna", { tool: "dues" }, (s) => rs(dues(s.book).reduce((n, d) => n + Math.round(d.amount * 100), 0) / 100)), look("Shelf dekhna", { tool: "stock" }, (s) => count(stock(s.book, s.products).filter((x) => x.pieces < 10).length, "kam")), look("Expiry dekhna", { tool: "expiry" }, risky), look("Grahak ki baatein dekhna", { tool: "brief" })],
});

/** Who last brought each item, so every order goes to the right supplier. */
const needModel = (shop: Shop) => { if (!shop.model) throw new Error("no forecast"); };
export function orderBySupplier(shop: Shop): { supplier: string | null; lines: { productId: string; item: string; pieces: number; rate: number | null }[]; about: number | null }[] {
  const groups = new Map<string | null, { productId: string; item: string; pieces: number; rate: number | null }[]>();
  const past = [...shop.book.deliveries].sort((a, b) => b.at.localeCompare(a.at));
  for (const o of outlook(shop).filter((x) => x.order > 0)) {
    const from = past.find((d) => d.items.some((i) => i.productId === o.productId));
    const rate = from?.items.find((i) => i.productId === o.productId)?.rate ?? null;
    const key = from && from.supplier !== TOLD ? from.supplier : null;
    groups.set(key, [...(groups.get(key) ?? []), { productId: o.productId, item: o.item, pieces: o.order, rate }]);
  }
  return [...groups].sort(([a], [b]) => Number(a === null) - Number(b === null)).map(([supplier, lines]) => ({ supplier, lines, about: lines.every((l) => l.rate !== null) ? lines.reduce((n, l) => n + Math.round(l.rate! * 100) * l.pieces, 0) / 100 : null }));
}

const restock = (): Job => ({
  id: "restock", name: "Order taiyar karo", about: "Shelf se supplier ke message tak",
  start: plain("ठीक है, इस हफ़्ते का ऑर्डर बनाती हूं।", "Theek hai, is hafte ka order banati hoon."),
  steps: [
    look("Shelf dekhna", { tool: "stock" }, (s) => count(stock(s.book, s.products).filter((x) => x.pieces < 10).length, "kam")),
    look("Bikri ka andaaza lagana", { tool: "forecast" }, short),
    { name: "Supplier aur rate dhoondhna", run: (shop) => {
      needModel(shop);
      const all = orderBySupplier(shop); const known = all.filter((g) => g.supplier);
      if (!known.length) return { say: plain("इन चीज़ों का कोई पुराना बिल नहीं है।", "In cheezon ka koi purana bill nahi hai."), result: "Purana bill nahi hai", panel: "orders" };
      const total = known.reduce((n, g) => n + Math.round((g.about ?? 0) * 100), 0) / 100;
      return { say: { hi: T`${known.length} सप्लायर से मंगाना है। पिछले रेट से करीब ${total} रुपये लगेंगे।`, show: `${known.length} supplier se mangana hai. Pichhle rate se kareeb ${rs(total)} lagenge.` }, result: `${known.length} supplier, ~${rs(total)}`, panel: "orders" };
    } },
    { name: "Message likhna", run: (shop) => {
      needModel(shop);
      const all = orderBySupplier(shop);
      if (!all.length) return { say: plain("इस हफ़्ते का माल काफ़ी है।", "Is hafte ka maal kaafi hai."), result: "Zaroorat nahi", panel: "orders" };
      const ready = all.map((g) => ({ label: g.supplier ?? "Supplier nahi pata", text: `Namaste${g.supplier ? ` ${g.supplier}` : ""}, yeh maal bhejna hai:\n${g.lines.map((l) => `${l.item}: ${l.pieces}`).join("\n")}\nDhanyavaad.` }));
      return { say: { hi: T`${ready.length} ऑर्डर तैयार हैं। देखकर भेज दीजिए।`, show: `${ready.length} order taiyar hain. Dekhkar bhej dijiye.` }, result: `${ready.length} message taiyar`, panel: "orders", ready };
    } },
  ],
});

/** Credit older than a week, asked for politely. */
const reminders = (): Job => ({
  id: "reminders", name: "Udhaar yaad dilao", about: "Purane udhaar ke narm message",
  start: plain("ठीक है, पुराना उधार देखती हूं।", "Theek hai, purana udhaar dekhti hoon."),
  steps: [
    look("Khata dekhna", { tool: "khata" }, credit),
    { name: "Purana udhaar chunna", run: (shop) => { const old = lateAccounts(shop); return old.length
      ? { say: { hi: T`${old.length} ग्राहक का उधार सात दिन से पुराना है।`, show: `${old.length} grahak ka udhaar saat din se purana hai.` }, result: old.map((a) => a.customer).join(", "), panel: "khata" }
      : { say: plain("सात दिन से पुराना कोई उधार नहीं है।", "Saat din se purana koi udhaar nahi hai."), result: "Koi nahi", panel: "khata" }; } },
    { name: "Message likhna", run: (shop) => { const ready = lateAccounts(shop).map((a) => ({ label: a.customer, text: `Namaste ${a.customer} ji, dukaan par aapke ${rs(a.amount)} baaki hain. Jab suvidha ho, de dijiyega. Dhanyavaad.` })); return ready.length
      ? { say: { hi: T`${ready.length} संदेश तैयार हैं। भेजने से पहले पढ़ लीजिए।`, show: `${ready.length} message taiyar hain. Bhejne se pehle padh lijiye.` }, result: `${ready.length} message taiyar`, panel: "khata", ready }
      : { say: plain("किसी को याद दिलाने की ज़रूरत नहीं है।", "Kisi ko yaad dilane ki zaroorat nahi hai."), result: "Zaroorat nahi", panel: "khata" }; } },
  ],
});
export const lateAccounts = ({ book, now }: Shop) => accounts(book).filter((a) => a.amount > 0 && now.getTime() - Date.parse(a.since) > 7 * 86_400_000);

/** A price between buying and selling, never under what the shop paid. */
export function clearPrice(shop: Shop) {
  for (const e of atRisk(expiring(shop.book, shop.products, shop.model, shop.now)).filter((x) => x.days >= 0 && x.left)) {
    const m = margins(shop.book, shop.products).find((x) => x.productId === e.productId);
    if (!m) continue;
    const price = Math.max(m.cost, Math.floor((m.price + m.cost) / 2));
    if (price < m.price) return { ...e, was: m.price, cost: m.cost, price };
  }
  return null;
}
const clearOld = (): Job => ({
  id: "clear_old", name: "Purana maal bachao", about: "Expiry se pehle bechne ka daam",
  start: plain("ठीक है, देखती हूं कौन सा माल बच सकता है।", "Theek hai, dekhti hoon kaun sa maal bach sakta hai."),
  steps: [
    look("Tareekh dekhna", { tool: "expiry" }, risky),
    { name: "Khareed bhaav dekhna", run: (shop) => { const c = clearPrice(shop); if (!c) return { say: plain("दाम घटाने लायक कुछ नहीं है।", "Daam ghatane layak kuch nahi hai."), result: "Kuch nahi", panel: "expiry" };
      const p = shop.products.find((x) => x.id === c.productId)!; return { say: { hi: T`${hindiName(p)} ${c.cost} में खरीदा था और ${c.was} में बिकता है।`, show: `${c.item} ${rs(c.cost)} mein khareeda tha aur ${rs(c.was)} mein bikta hai.` }, result: `${rs(c.cost)} → ${rs(c.was)}`, panel: "profit", lit: c.productId }; } },
    { name: "Naya daam rakhna", run: (shop) => { const c = clearPrice(shop); if (!c) return { say: plain("कोई दाम नहीं बदला।", "Koi daam nahi badla."), result: "Zaroorat nahi" };
      const p = shop.products.find((x) => x.id === c.productId)!; return { say: { hi: T`${hindiName(p)} का दाम ${c.was} से ${c.price} कर दूं? खरीद से नीचे नहीं जाएगा।`, show: `${c.item} ka daam ${rs(c.was)} se ${rs(c.price)} kar doon? Khareed se neeche nahi jayega.` }, result: `${rs(c.price)}`, panel: "profit", lit: c.productId, ask: { do: "set_price", productId: c.productId, item: c.item, price: c.price } }; } },
  ],
});

const prepare = (supplier: string | null): Job => ({
  id: "delivery_prep", name: "Delivery ki taiyari", about: "Supplier ka pichhla record, phir ginti",
  start: plain("ठीक है, माल गिनने से पहले पुराना रिकॉर्ड देखती हूं।", "Theek hai, maal ginne se pehle purana record dekhti hoon."),
  steps: [
    look("Pichhle farak dekhna", { tool: "problems", supplier }),
    look("Baaki dena dekhna", { tool: "dues", supplier }),
    { name: "Ginti kholna", run: () => ({ say: plain("अब माल गिनिए, मैं बिल से मिलाऊंगी।", "Ab maal giniye, main bill se milaungi."), result: "Ginti shuru", go: "delivery" }) },
  ],
});

export const JOBS: Record<JobId, (supplier: string | null) => Job> = { open_day: openDay, restock, reminders, clear_old: clearOld, delivery_prep: prepare, close_day: closeDay };

const CALLS: Partial<Record<string, string>> = { sell: "Bikri likhna", credit: "Khata likhna", finished: "Khatam likhna", shelf_count: "Shelf ginti likhna", note_expiry: "Tareekh likhna", order_plan: "Order dekhna", sales: "Bikri dekhna", khata: "Khata dekhna", dues: "Supplier ka dena dekhna", stock: "Shelf dekhna", forecast: "Bikri ka andaaza lagana", profit: "Munafa nikaalna", expiry: "Expiry dekhna", day_report: "Hisaab dekhna" };
/** Several things asked in one breath: "Maggi khatam likho, phir Ramesh ka khata batao". Each write still waits for its own "haan". */
export const custom = (calls: Call[], help: Pick<Helpers, "similar" | "guide"> = {}): Job => ({
  id: "custom", name: "Aapka kaam", about: "", start: { hi: T`ठीक है, ${calls.length} काम एक एक करके करती हूं।`, show: `Theek hai, ${calls.length} kaam ek ek karke karti hoon.` },
  steps: calls.map((c) => ({ name: CALLS[c.tool] ?? "Dekhna", run: async (shop) => {
    const f = await runTool(c, shop, help.similar, help.guide);
    const a = f.action;
    const write = a && a.do !== "open" && a.do !== "run" && a.do !== "many" ? a : null;
    return { say: f.say, result: f.say.show, panel: f.panel, lit: f.lit, ask: write };
  } })),
});
export const isMany = (calls: Call[]) => calls.length >= 2 && calls.some((c) => (WRITES as readonly string[]).includes(c.tool));

const PHRASES: [JobId, RegExp][] = [
  ["close_day", /(dukaan|dukan|shop)\s+(ab\s+)?(band|close)\s*(kar|karo|karni|karna|ka kaam|kardo)|दुकान\s+(अब\s+)?बंद\s*(कर|का)|close (the |my )?shop/i],
  ["open_day", /subah ka (kaam|round)|subah ki shuruaat|din shuru kar|सुबह का (काम|राउंड)|दिन शुरू कर|start (the|my) day/i],
  ["restock", /order (taiyar|tayyar|bana ?do|bana ?kar|banao)|ऑर्डर (तैयार|बना)|(prepare|make) (the |an? )?order/i],
  ["reminders", /(udhaar|udhar|khata)( wale| walon| ko| ka| ki)* (yaad|message|sandesh)|उधार.{0,12}(याद|मैसेज|संदेश)|remind .{0,20}(credit|customers|owe)/i],
  ["clear_old", /purana (maal|saamaan) (bacha|bech|nikaal|nikal)|पुराना (माल|सामान) (बचा|बेच|निकाल)|clear (the )?old stock/i],
];
/** Plain phrases start an automation at once, with no internet. */
export const jobIn = (text: string): JobId | null => (/\b(kaise|how|kya hai)\b|कैसे/i.test(text) ? null : PHRASES.find(([, r]) => r.test(text))?.[0] ?? null);
export const isStop = (text: string) => /^\s*(munshi[ ,]*)?(ruko|ruk jao|bas|bas karo|rehne do|stop|cancel|chhodo|रुको|रुक जाओ|बस|बस करो|रहने दो|छोड़ो|स्टॉप)[\s.!।]*$/i.test(text);

export type StepState = "wait" | "now" | "ask" | "done" | "left" | "failed";
export interface Io {
  shop: () => Shop;
  /** Shows a change to one step. */
  mark: (index: number, state: StepState, out?: Out) => void;
  /** Resolves when the sentence has been heard, or cut off. */
  speak: (line: Line) => Promise<void>;
  confirm: (action: Write) => Promise<boolean>;
  write: (action: Write) => boolean;
  stopped: () => boolean;
}
const DONE: Line = { hi: "सब काम हो गया।", show: "Sab kaam ho gaya." };
const STOP: Line = { hi: "ठीक है, रोक दिया।", show: "Theek hai, rok diya." };
const LEFT: Line = { hi: "ठीक है, यह छोड़ दिया।", show: "Theek hai, yeh chhod diya." };
const BROKE: Line = { hi: "यह काम नहीं हो पाया, आगे बढ़ती हूं।", show: "Yeh kaam nahi ho paya, aage badhti hoon." };

/** Does the steps in order and says each one. Every step is shown as it really is, never ahead of time. */
export async function runJob(job: Job, io: Io): Promise<Omit<Run, "id" | "at">> {
  const lines: Run["lines"] = [];
  const end = async (state: Run["state"], say: Line) => { await io.speak(say); return { job: job.id, name: job.name, state, lines }; };
  await io.speak(job.start);
  for (const [i, step] of job.steps.entries()) {
    if (io.stopped()) return end("stopped", STOP);
    io.mark(i, "now");
    let out: Out;
    try { out = await step.run(io.shop()); } catch { io.mark(i, "failed"); lines.push({ name: step.name, state: "failed", result: "" }); await io.speak(BROKE); continue; }
    if (io.stopped()) return end("stopped", STOP);
    if (out.ask) {
      io.mark(i, "ask", out);
      const [, yes] = await Promise.all([io.speak(out.say), io.confirm(out.ask)]);
      if (io.stopped()) return end("stopped", STOP);
      const state = !yes ? "left" : io.write(out.ask) ? "done" : "failed";
      io.mark(i, state, out);
      lines.push({ name: step.name, state, result: out.result });
      if (state !== "done") await io.speak(state === "left" ? LEFT : BROKE);
      continue;
    }
    io.mark(i, "now", out);
    await io.speak(out.say);
    if (io.stopped()) return end("stopped", STOP);
    io.mark(i, "done", out);
    lines.push({ name: step.name, state: "done", result: out.result });
  }
  return end("done", DONE);
}

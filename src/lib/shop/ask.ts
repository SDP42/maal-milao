import { closeness, matchProduct } from "@/lib/engine/match";
import type { Product } from "@/lib/engine/types";
import type { Line } from "@/lib/speech/lines";
import { dues, incoming, type Book } from "./book";

export const TOOLS = ["dues", "last_rate", "last_delivery", "problems", "finished", "none"] as const;
/** What the model is allowed to return: which lookup to run and for whom. Never an answer. */
export interface Plan { tool: (typeof TOOLS)[number]; supplier: string | null; item: string | null; /** Offline only: true when the question names nobody. */ unnamed?: boolean }
export interface Answer extends Line { sources: string[] }

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const dayHi = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("hi-IN", { day: "numeric", month: "long" });
const NOTHING: Answer = { hi: "मेरे पास इसका हिसाब नहीं है।", show: "Mere paas iska hisaab nahi hai.", sources: [] };

/** A plain word check, used with no internet or when the model fails. */
export function planOffline(question: string): Plan {
  const q = question.toLowerCase();
  const has = (...words: string[]) => words.some((w) => q.includes(w));
  const tool = has("kitna dena", "dena hai", "baaki", "baki", "udhaar", "due", "देना", "बाकी", "उधार") ? "dues"
    : has("rate", "bhaav", "bhav", "daam", "रेट", "भाव", "दाम") ? "last_rate"
    : has("khatam", "mangana", "mangwana", "order", "खत्म", "ख़त्म", "मंगाना", "मंगवाना") ? "finished"
    : has("galat", "gadbad", "kam nikla", "kam aaya", "problem", "गलत", "गड़बड़", "कम") ? "problems"
    : has("kab aaya", "kab aayi", "pichhli", "pichli", "aakhri", "कब", "पिछली", "आखिरी") ? "last_delivery" : "none";
  // "HUL ko", "Gupta ka": a name before one of these words is someone in particular.
  const named = question.match(/(\S+)\s+(?:ko|ka|ke|ki|को|का|के|की)(?=\s|$)/i)?.[1] ?? null;
  const general = !named || /^(kis|kisi|sab|sabka|kul|kiska|aaj|kal|maal|paise|किस|किसी|सब|कुल|आज|कल|माल|पैसे)$/i.test(named);
  return { tool, supplier: question, item: question, unnamed: general };
}

/** Runs one lookup over the shop's own records. Every number comes from here. */
export function answer(plan: Plan, book: Book, products: Product[]): Answer {
  const names = [...new Set(book.deliveries.map((d) => d.supplier))];
  const best = plan.supplier ? names.map((n) => ({ n, s: closeness(plan.supplier!, n) })).sort((a, b) => b.s - a.s)[0] : undefined;
  const supplier = best && best.s >= 0.6 ? best.n : null;
  const product = plan.item ? matchProduct(plan.item, products).product : null;
  const hi = (name: string) => products.find((p) => p.name === name)?.aliases.find((a) => /[\u0900-\u097F]/.test(a)) ?? name;
  const recent = [...book.deliveries].sort((a, b) => b.at.localeCompare(a.at));

  if (plan.tool === "dues") {
    const all = dues(book);
    // Someone was named but is not in the book. Never answer with another supplier's money.
    if (!supplier && plan.supplier && !plan.unnamed) return NOTHING;
    if (supplier) {
      const row = all.find((d) => closeness(d.supplier, supplier) === 1);
      if (!row) return { hi: `${supplier} का कुछ बाकी नहीं है।`, show: `${supplier} ka kuch baaki nahi hai.`, sources: recent.filter((d) => d.supplier === supplier).slice(0, 1).map((d) => d.id) };
      return { hi: `${supplier} को ${row.amount} रुपये देने हैं${row.next ? `, ${dayHi(row.next)} तक` : ""}।`, show: `${supplier} ko ${rs(row.amount)} dene hain${row.next ? `, ${day(row.next)} tak` : ""}.`, sources: row.deliveries.map((d) => d.id) };
    }
    if (!all.length) return { hi: "किसी का कुछ बाकी नहीं है।", show: "Kisi ka kuch baaki nahi hai.", sources: [] };
    const total = all.reduce((n, d) => n + Math.round(d.amount * 100), 0) / 100;
    return { hi: `कुल ${total} रुपये देने हैं। सबसे पहले ${all[0].supplier}, ${all[0].amount} रुपये।`, show: `Kul ${rs(total)} dene hain. Sabse pehle ${all[0].supplier}, ${rs(all[0].amount)}.`, sources: all.flatMap((d) => d.deliveries.map((x) => x.id)) };
  }
  if (plan.tool === "last_rate" && product) {
    const found = recent.filter((d) => !supplier || d.supplier === supplier).flatMap((d) => d.items.filter((i) => i.productId === product.id && i.rate !== null).map((i) => ({ d, i })));
    if (!found.length) return NOTHING;
    const [now, before] = found;
    const change = before && before.i.rate !== now.i.rate ? { hi: ` उससे पहले ${before.i.rate} था।`, show: ` Usse pehle ${rs(before.i.rate!)} tha.` } : { hi: "", show: "" };
    return { hi: `${hi(product.name)} पिछली बार ${now.i.rate} रुपये में आया, ${now.d.supplier} से।${change.hi}`, show: `${product.name} pichhli baar ${rs(now.i.rate!)} mein aaya, ${now.d.supplier} se.${change.show}`, sources: [now.d.id, ...(change.show ? [before.d.id] : [])] };
  }
  if (plan.tool === "last_delivery") {
    const d = recent.find((x) => (!supplier || x.supplier === supplier) && (!product || x.items.some((i) => i.productId === product.id)));
    if (!d || (!supplier && !product) || (plan.unnamed === undefined && ((plan.item && !product) || (plan.supplier && !supplier)))) return NOTHING;
    const i = product && d.items.find((x) => x.productId === product.id);
    return i ? { hi: `${hi(i.item)} ${dayHi(d.at)} को आया, ${i.pieces} पीस, ${d.supplier} से।`, show: `${i.item} ${day(d.at)} ko aaya, ${i.pieces} piece, ${d.supplier} se.`, sources: [d.id] }
      : { hi: `${d.supplier} का माल ${dayHi(d.at)} को आया।`, show: `${d.supplier} ka maal ${day(d.at)} ko aaya.`, sources: [d.id] };
  }
  if (plan.tool === "problems") {
    const list = recent.filter((d) => !supplier || d.supplier === supplier);
    const short = list.filter((d) => d.issues.some((i) => i.kind === "short"));
    if (!list.length || (plan.unnamed === undefined && plan.supplier && !supplier)) return NOTHING;
    if (!short.length) return { hi: `${supplier ?? "सब सप्लायर"} की ${list.length} डिलीवरी में माल कम नहीं निकला।`, show: `${supplier ?? "Sab supplier"} ki ${list.length} delivery mein maal kam nahi nikla.`, sources: list.map((d) => d.id) };
    const who = supplier ?? "Sab supplier";
    return { hi: `${supplier ?? "सब सप्लायर"} की ${list.length} डिलीवरी में से ${short.length} में माल कम निकला।`, show: `${who} ki ${list.length} delivery mein se ${short.length} mein maal kam nikla.`, sources: short.map((d) => d.id) };
  }
  if (plan.tool === "finished") {
    const gone = incoming(book).filter((i) => i.finished);
    if (!gone.length) return { hi: "आपने किसी माल को ख़त्म नहीं लिखा है।", show: "Aapne kisi maal ko khatam nahi likha hai.", sources: [] };
    return { hi: `मंगाना है: ${gone.map((i) => hi(i.item)).join(", ")}।`, show: `Mangana hai: ${gone.map((i) => `${i.item} (${i.supplier})`).join(", ")}.`, sources: gone.map((i) => i.deliveryId) };
  }
  return NOTHING;
}

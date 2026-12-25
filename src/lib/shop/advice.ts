import { hindiName, type Shop } from "@/lib/agent/tools";
import type { JobId } from "@/lib/agent/types";
import { promises } from "@/lib/agent/contact";
import { D, T } from "@/lib/i18n/say";
import type { Line } from "@/lib/speech/lines";
import { ahead, cashAhead, creditCheck, eventPlans, slow } from "./ahead";
import { away, canClaim, closing, losses, openClaims, papersDue, shrunk, todaySoFar, unconfirmed } from "./care";
import { dues } from "./book";
import { between } from "./events";
import { margins } from "./profit";
import { dayOf, saleTotal } from "./till";

export type Part = "do" | "events" | "money" | "goods" | "people" | "papers";
export interface Advice { id: string; /** What happened, what may happen, or what to do. */ kind: "seen" | "likely"; say: Line; /** Rupees at stake, only when they can be worked out. */ rupees: number | null; go: { part: Part } | { job: JobId } | { talk: string }; urgent: number }
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Everything worth doing now, the most pressing first. Each one comes from a rule that can be read here. */
export function advise(shop: Shop): Advice[] {
  const out: Advice[] = [];
  const name = (id: string, item = "") => { const p = shop.products.find((x) => x.id === id); return p ? hindiName(p) : item; };
  const put = (id: string, kind: Advice["kind"], urgent: number, rupees: number | null, say: Line, go: Advice["go"]) => out.push({ id, kind, urgent, rupees: rupees === null ? null : Math.round(rupees), say, go });
  const today = dayOf(shop.now);

  const cash = cashAhead(shop);
  if (cash?.short) { const n = between(today, cash.short.day); put("cash", "likely", 98, -cash.lowest.left, { hi: T`अंदाज़ा है, ${n} दिन में पैसे कम पड़ेंगे। करीब ${-cash.lowest.left} रुपये का इंतज़ाम कीजिए।`, show: `Andaaza hai, ${n} din mein paise kam padenge. Kareeb ${rs(-cash.lowest.left)} ka intezaam kijiye.` }, { part: "money" }); }
  for (const d of dues(shop.book)) { if (!d.next) continue; const n = between(today, d.next); if (n > 3) continue;
    put(`due-${d.supplier}`, "seen", n < 0 ? 95 : 80 - n, d.amount, n < 0 ? { hi: T`${d.supplier} के ${d.amount} रुपये की तारीख़ निकल गई है।`, show: `${d.supplier} ke ${rs(d.amount)} ki tareekh nikal gayi hai.` } : { hi: T`${d.supplier} को ${n} दिन में ${d.amount} रुपये देने हैं।`, show: `${d.supplier} ko ${n} din mein ${rs(d.amount)} dene hain.` }, { part: "money" }); }

  // What an empty shelf would cost this week.
  const out7 = ahead(shop, 7).map((a) => { const need = a.daily.reduce((n, x) => n + x, 0); const miss = Math.max(0, need - a.have); return { ...a, miss: Math.round(miss), lost: a.cost !== null && a.price ? miss * (a.price - a.cost) : null, sales: miss * (a.price ?? 0) }; }).filter((a) => a.miss >= 1).sort((x, y) => (y.lost ?? 0) - (x.lost ?? 0) || y.sales - x.sales);
  if (out7.length) { const top = out7[0]; const lost = out7.reduce((n, a) => n + a.sales, 0);
    put("order", "likely", 90, lost, { hi: T`इस हफ़्ते ${out7.length} चीज़ें कम पड़ेंगी, पहले ${name(top.productId)}। नहीं मंगाया तो करीब ${Math.round(lost)} रुपये की बिक्री जाएगी।`, show: `Is hafte ${out7.length} cheezein kam padengi, pehle ${top.item}. Nahi mangaya toh kareeb ${rs(lost)} ki bikri jayegi.` }, { job: "restock" }); }
  for (const e of eventPlans(shop, 45).filter((x) => !x.long && x.items.some((i) => i.order > 0) && x.event.end >= today && between(today, x.orderBy) <= 7).slice(0, 2)) {
    const items = e.items.filter((i) => i.order > 0);
    put(`event-${e.event.id}`, "likely", e.late ? 88 : 76, null, { hi: e.late ? T`${e.event.name_hi} की खरीदारी शुरू है। ${name(items[0].productId)} ${items[0].order} आज ही मंगा लीजिए।` : T`${e.event.name_hi} ${e.days} दिन में है। ${name(items[0].productId)} ${items[0].order} मंगा लीजिए।`, show: e.late ? `${e.event.name} ki khareedari shuru hai. ${items[0].item} ${items[0].order} aaj hi manga lijiye.` : `${e.event.name} ${e.days} din mein hai. ${items[0].item} ${items[0].order} manga lijiye.` }, { job: "festival_prep" });
  }
  for (const c of canClaim(shop).slice(0, 2)) put(`claim-${c.productId}`, "likely", 74, c.rupees, { hi: T`${name(c.productId)} ${c.pieces} तारीख़ से पहले नहीं बिकेंगे। ${c.supplier} से बदलने को कहिए।`, show: `${c.item} ${c.pieces} tareekh se pehle nahi bikenge. ${c.supplier} se badalne ko kahiye.` }, { part: "goods" });
  // Asked for and not there: the plainest sign of what to buy.
  const asked = new Map<string, { hi: string; show: string; n: number }>();
  for (const x of shop.book.missed ?? []) { if (between(dayOf(x.at), today) > 7) continue; const row = asked.get(x.productId ?? x.item) ?? { hi: x.productId && shop.products.some((q) => q.id === x.productId) ? name(x.productId) : x.item, show: x.item, n: 0 }; row.n += 1; asked.set(x.productId ?? x.item, row); }
  const want = [...asked.values()].sort((a, b) => b.n - a.n)[0];
  if (want) put("missed", "seen", 70 + Math.min(20, want.n * 4), null, { hi: T`${want.hi} हफ़्ते में ${want.n} बार मांगा गया और नहीं मिला। अगले ऑर्डर में जोड़िए।`, show: `${want.show} hafte mein ${want.n} baar maanga gaya aur nahi mila. Agle order mein jodiye.` }, { job: "restock" });
  const last = closing(shop)[0];
  if (last && last.days <= 2) put("claim-last", "seen", last.days < 0 ? 66 : 94, last.claim.rupees, last.days < 0
    ? { hi: T`${last.claim.supplier} को ${name(last.claim.productId, last.claim.item)} के बारे में बताने की तारीख़ निकल गई। फिर भी एक बार कहिए।`, show: `${last.claim.supplier} ko ${last.claim.item} ke baare mein batane ki tareekh nikal gayi. Phir bhi ek baar kahiye.` }
    : { hi: T`${last.claim.supplier} को ${last.claim.pieces} ${name(last.claim.productId, last.claim.item)} के बारे में आज ही बताइए। आखिरी दिन ${D(last.by)} है।`, show: `${last.claim.supplier} ko ${last.claim.pieces} ${last.claim.item} ke baare mein aaj hi bataiye. Aakhri din ${new Date(`${last.by}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" })} hai.` }, { part: "goods" });
  const open = openClaims(shop.book);
  if (open.length && !(last && last.days <= 2)) put("claims", "seen", 60, open.reduce((n, c) => n + (c.rupees ?? 0), 0) || null, { hi: T`सप्लायर से ${open.length} क्लेम वापस मिलना बाकी है।`, show: `Supplier se ${open.length} claim wapas milna baaki hai.` }, { part: "goods" });
  const upi = unconfirmed(shop);
  if (upi.length) put("upi", "seen", 85, upi.reduce((n, s) => n + saleTotal(s), 0), { hi: T`${upi.length} यूपीआई बिक्री का पैसा आया या नहीं, यह पक्का नहीं है। बैंक ऐप में देखिए।`, show: `${upi.length} UPI bikri ka paisa aaya ya nahi, yeh pakka nahi hai. Bank app mein dekhiye.` }, { part: "money" });
  const m = margins(shop.book, shop.products).filter((x) => x.lost > 0);
  if (m.length) { const top = m[0]; put("margin", "seen", 58, null, { hi: T`${name(top.productId)} का रेट बढ़ा है। अब एक पर ${top.margin} रुपये ही बचते हैं।`, show: `${top.item} ka rate badha hai. Ab ek par ${rs(top.margin)} hi bachte hain.` }, { part: "goods" }); }
  for (const s of shrunk(shop).slice(0, 1)) put("pack", "seen", 56, null, { hi: T`${name(s.productId)} का पैकेट छोटा हुआ है। हर ग्राम ${s.dearer} प्रतिशत महंगा है।`, show: `${s.item} ka packet chhota hua hai. Har gram ${s.dearer}% mehenga hai.` }, { part: "goods" });
  for (const x of promises(shop.book, shop.now).slice(0, 2)) put(`talk-${x.id}`, "seen", 78, null, { hi: T`${x.to} ने ${D(x.by!)} कहा था। हो गया या दोबारा पूछें?`, show: `${x.to} ne ${new Date(`${x.by}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long" })} kaha tha. Ho gaya ya dobara poochhein?` }, { talk: x.id });
  const late = creditCheck(shop).filter((c) => c.flag !== "ok");
  if (late.length) put("credit", "seen", late.some((c) => c.flag === "stop") ? 72 : 62, late.reduce((n, c) => n + c.amount, 0), { hi: T`${late[0].customer} का उधार ${late[0].days} दिन पुराना है। नया उधार देने से पहले पूछिए।`, show: `${late[0].customer} ka udhaar ${late[0].days} din purana hai. Naya udhaar dene se pehle poochhiye.` }, { job: "reminders" });
  const gone = away(shop)[0];
  if (gone) put("away", "seen", 50, null, { hi: T`${gone.customer} हर ${gone.every} दिन में आते थे। अब ${gone.days} दिन से नहीं आए।`, show: `${gone.customer} har ${gone.every} din mein aate the. Ab ${gone.days} din se nahi aaye.` }, { part: "people" });
  const dead = slow(shop);
  if (dead.length) put("slow", "seen", 54, dead.reduce((n, d) => n + (d.stuck ?? 0), 0) || null, { hi: T`${dead.length} चीज़ें डेढ़ महीने से ज़्यादा चलेंगी। इन्हें अभी मत मंगाइए।`, show: `${dead.length} cheezein dedh mahine se zyada chalengi. Inhein abhi mat mangaiye.` }, { part: "goods" });
  const lost = losses(shop)[0];
  if (lost) put("gap", "seen", 64, lost.rupees, { hi: T`${name(lost.productId)} हिसाब से ${lost.missing} कम निकले। दोबारा गिन लीजिए।`, show: `${lost.item} hisaab se ${lost.missing} kam nikle. Dobara gin lijiye.` }, { part: "goods" });
  const paper = papersDue(shop).find((p) => p.days <= 30);
  if (paper) put("paper", "seen", paper.days < 7 ? 82 : 48, null, paper.days < 0 ? { hi: T`${paper.name} की तारीख़ निकल गई है।`, show: `${paper.name} ki tareekh nikal gayi hai.` } : { hi: T`${paper.name} की तारीख़ ${paper.days} दिन में निकलेगी।`, show: `${paper.name} ki tareekh ${paper.days} din mein niklegi.` }, { part: "papers" });
  const day = todaySoFar(shop);
  if (day && day.percent <= -40) put("day", "seen", 52, day.usual - day.now, { hi: T`आज अब तक बिक्री रोज़ से ${-day.percent} प्रतिशत कम लिखी है। कुछ लिखना रह गया हो तो बोलिए।`, show: `Aaj ab tak bikri roz se ${-day.percent}% kam likhi hai. Kuch likhna reh gaya ho toh boliye.` }, { part: "do" });
  return out.sort((a, b) => b.urgent - a.urgent);
}

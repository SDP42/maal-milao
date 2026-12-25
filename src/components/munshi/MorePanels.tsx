"use client";

import { useMemo, useState } from "react";
import type { Shop } from "@/lib/agent/tools";
import { matchProduct } from "@/lib/engine/match";
import { useLang } from "@/lib/i18n/local";
import { change, type Pay } from "@/lib/shop/book";
import { addExpiry, atRisk, expiring, removeExpiry } from "@/lib/shop/expiry";
import { LABEL } from "@/lib/engine/loose";
import { wantText, type CustomerOrder, type Post } from "@/lib/shop/inbox";
import { margins, profit, setPrice } from "@/lib/shop/profit";
import { dayReport, reportText } from "@/lib/shop/report";
import { addSale, dayOf, saleTotal } from "@/lib/shop/till";
import { useTile, useWords } from "@/components/munshi/useTile";
import { figures } from "@/lib/agent/said";
import { dateIn, isDrop, isRead, isSend, itemIn, nameIn, packetsIn, payIn } from "@/lib/agent/tiles";
import { hindiName } from "@/lib/agent/tools";
import { D, J, T } from "@/lib/i18n/say";
import { getBook } from "@/lib/shop/book";
import { rs } from "./Panels";

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function ProfitPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const list = margins(shop.book, shop.products);
  const now = profit(shop.book, [dayOf(shop.now)]);
  const { m: munshi } = useTile();
  useWords((text, heard) => {
    // "16 karun toh?" is a question about the price, and Munshi answers it.
    if (/bech|bik[ae]|\bto+h?\b|\?|बेच|बिक|तो/i.test(text)) return false;
    const p = itemIn(text, shop.products);
    const n = figures(text);
    // "Ek Surf" is a sale or a count. A price is taken only when it is called one.
    if (!p || n.length !== 1 || !(n[0] > 0) || !/daa?m|price|rate|bhaa?v|rupa|दाम|रेट|भाव|रुप/i.test(text)) return false;
    munshi.propose({ do: "set_price", productId: p.id, item: p.name, price: n[0] }, { hi: T`${hindiName(p)} का दाम ${n[0]} रुपये। लिख दूं?`, show: `${p.name} ka daam ${rs(n[0])}. Likh doon?` }, heard);
    return true;
  });
  const none = shop.products.filter((p) => !list.some((m) => m.productId === p.id));
  return (
    <div className="split">
      <div><h3>{t("Ek piece par kitna bachta hai")}</h3>
        <ul className="lines">{list.map((m) => { const n = Number(draft[m.productId]); return <li key={m.productId}><span><b>{m.item}</b><small>{t("Khareed")} {rs(m.cost)}{m.lost > 0 && <em className="lost">, {t("rate badha, munafa ghata")} {rs(m.lost)}</em>}</small></span><b className="fig" data-loss={m.margin <= 0 || undefined}>{rs(m.margin)}</b>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (n > 0 && setPrice(m.productId, Math.round(n * 100) / 100)) setDraft((d) => ({ ...d, [m.productId]: "" })); }}><input className="num" type="number" min={1} step="any" inputMode="decimal" aria-label={`${m.item}: ${t("Bikri ka daam")}`} placeholder={String(m.price)} value={draft[m.productId] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [m.productId]: e.target.value }))} />{draft[m.productId] && <button className="btn quiet small">{t("Sahi karo")}</button>}</form>
        </li>; })}</ul>
        {none.length > 0 && <p className="fine">{t("Inka khareed bill nahi hai")}: {none.map((p) => p.name).join(", ")}</p>}
      </div>
      <div><h3>{t("Aaj maal par munafa")}</h3><p className="grand">{now.covered ? rs(now.profit) : "–"}</p>
        {now.unknown.length > 0 && <p>{t("Inka khareed bill nahi hai")}: {now.unknown.join(", ")}</p>}
        {list.filter((m) => m.keep !== null).map((m) => <p key={m.productId} className="note">{m.item}: {t("pehle jitna bachane ke liye daam")} {rs(m.keep!)}. {t("Par packet ke MRP se upar mat bechiye.")}</p>)}
        <p className="fine">{t("Munafa = bikri ka daam minus aakhri bill ka rate. Kiraya, bijli aur mazdoori ismein nahi hai.")}</p></div>
    </div>
  );
}

export function ExpiryPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [item, setItem] = useState(shop.products[0].id);
  const [date, setDate] = useState("");
  const [pieces, setPieces] = useState("");
  const list = useMemo(() => expiring(shop.book, shop.products, shop.model, shop.now), [shop]);
  const { m } = useTile();
  useWords((text, heard) => {
    const p = itemIn(text, shop.products);
    if (p && isDrop(text)) {
      const lot = list.find((e) => e.productId === p.id);
      if (!lot) return false;
      m.propose({ do: "page", run: () => { const old = getBook().expiry; return removeExpiry(lot.id) ? () => change((b) => ({ ...b, expiry: old })) : null; } }, { hi: T`${hindiName(p)}, ${D(lot.date)} वाली तारीख हटा दूं?`, show: `${p.name}, ${day(lot.date)} wali tareekh hata doon?` }, heard);
      return true;
    }
    const when = dateIn(text, shop.now);
    const packs = packetsIn(text);
    if (p || when || packs) {
      // Parts may come one at a time: the item, then its date.
      const id = p?.id ?? item, on = when ?? date, many = packs ?? (pieces ? Number(pieces) : null);
      const it = shop.products.find((x) => x.id === id)!;
      if (p) setItem(id);
      if (when) setDate(when);
      if (packs) setPieces(String(packs));
      if (!on) { m.reply({ hi: T`${hindiName(it)} की तारीख बोलिए। जैसे, बारह मार्च।`, show: `${it.name} ki tareekh boliye. Jaise, 12 March.` }, heard); return true; }
      if (!p && !when && !date) return true;
      m.propose({ do: "note_expiry", productId: id, date: on, pieces: many }, many ? { hi: T`${hindiName(it)} के ${many} पैकेट, ${D(on)}। लिख दूं?`, show: `${it.name} ke ${many} packet, ${day(on)}. Likh doon?` } : { hi: T`${hindiName(it)}, ${D(on)}। लिख दूं?`, show: `${it.name}, ${day(on)}. Likh doon?` }, heard);
      return true;
    }
    return false;
  });
  const risk = new Set(atRisk(list).map((e) => e.id));
  return (
    <div className="split">
      <div>{!list.length && <p>{t("Kisi maal ki tareekh nahi likhi hai.")}</p>}
        <ul className="lines">{list.map((e) => <li key={e.id} data-risk={risk.has(e.id) || undefined}><span><b>{e.item}</b><small>{day(e.date)}{e.pieces !== null && `, ${e.pieces}`}{e.sample && `, ${t("namoona")}`}</small>
          <small className="say">{e.days < 0 ? t("Tareekh nikal gayi, shelf se hatao") : e.left === null ? t("Andaaza nahi hai") : e.left === 0 ? t("Samay par bik jayega") : `${e.left} ${t("bach sakte hain")}${e.rupees ? `, ${rs(e.rupees)}` : ""}`}</small></span>
          <b className="fig">{e.days < 0 ? "–" : `${e.days} ${t("din")}`}</b><button type="button" className="link" onClick={() => removeExpiry(e.id)}>{t("Hatao")}</button></li>)}</ul>
        <p className="fine">{t("Andaaza bikri ke forecast se hai, jo namoona bikri par seekha hai. Purana maal pehle bikta hai, yeh maan kar.")}</p></div>
      <form onSubmit={(e) => { e.preventDefault(); if (addExpiry(item, date, pieces ? Number(pieces) : null)) { setDate(""); setPieces(""); } }}><h3>{t("Packet ki tareekh likho")}</h3>
        <label className="field">{t("Kaun sa saamaan?")}<select value={item} onChange={(e) => setItem(e.target.value)}>{shop.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field">{t("Expiry ki tareekh")}<input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field">{t("Kitne packet? Khaali matlab saare")}<input type="number" min={1} step={1} inputMode="numeric" value={pieces} onChange={(e) => setPieces(e.target.value)} /></label>
        <button className="btn main wide" disabled={!date}>{t("Likh do")}</button></form>
    </div>
  );
}

export function RequestsPanel({ shop, code }: { shop: Shop; code: string | null }) {
  const { t } = useLang();
  const [note, setNote] = useState("");
  const open = (shop.orders ?? []).filter((o) => !shop.book.closed?.includes(o.id)).toReversed();
  const close = (id: string) => change((b) => ({ ...b, closed: [...(b.closed ?? []), id].slice(-200) }));
  const lines = (o: Post<CustomerOrder>) => o.body.lines.map((l) => { const p = matchProduct(l.item, shop.products).product; return { ...l, p: p?.price && !l.unit ? p : null }; });
  const give = (o: Post<CustomerOrder>, how: Pay) => {
    const known = lines(o).filter((l) => l.p);
    const ok = addSale(known.map((l) => ({ productId: l.p!.id, item: l.p!.name, pieces: l.pieces, price: l.p!.price! })), how, how === "khata" ? o.body.name : null);
    if (ok) close(o.id);
    setNote(ok ? "Likh diya." : "Phone mein jagah nahi hai.");
    return ok;
  };
  const { m } = useTile();
  useWords((text, heard) => {
    if (!open.length || /bech|बेच/i.test(text)) return false;
    const named = nameIn(text, open.map((o) => o.body.name), 0.75);
    const o = open.find((x) => x.body.name === named) ?? (open.length === 1 ? open[0] : null);
    const how = payIn(text);
    const drop = isDrop(text);
    if (isRead(text) && !how && !drop) {
      const x = o ?? open[0];
      const items = x.body.lines.slice(0, 6).map(wantText);
      m.reply({ hi: T`${x.body.name} का ऑर्डर, ${J(items)}।`, show: `${x.body.name} ka order, ${items.join(", ")}.` }, heard);
      return true;
    }
    if (!how && !drop) return false;
    if (!o) { m.reply({ hi: "किस ग्राहक का ऑर्डर?", show: "Kis grahak ka order?" }, heard); return true; }
    const { closed, sales, credits } = getBook();
    const back = () => change((b) => ({ ...b, closed, sales, credits }));
    if (drop) { m.propose({ do: "page", run: () => (close(o.id) ? back : null) }, { hi: T`${o.body.name} का ऑर्डर हटा दूं?`, show: `${o.body.name} ka order hata doon?` }, heard); return true; }
    const priced = lines(o).filter((l) => l.p);
    if (!priced.length) { m.reply({ hi: "इस ऑर्डर के सामान का दाम नहीं पता।", show: "Is order ke saamaan ka daam nahi pata." }, heard); return true; }
    const total = saleTotal({ lines: priced.map((l) => ({ productId: l.p!.id, item: l.p!.name, pieces: l.pieces, price: l.p!.price! })) });
    const way = how === "khata" ? { hi: "उधार", show: "udhaar" } : how === "upi" ? { hi: "यूपीआई", show: "UPI" } : { hi: "कैश", show: "cash" };
    m.propose({ do: "page", run: () => (give(o, how!) ? back : null) }, { hi: T`${o.body.name} का ऑर्डर, ${total} रुपये, ${way.hi}। लिख दूं?`, show: `${o.body.name} ka order, ${rs(total)}, ${way.show}. Likh doon?` }, heard);
    return true;
  });
  return (
    <div>{!open.length && <p>{t("Abhi koi order nahi hai.")}</p>}
      <div className="split">{open.map((o) => { const all = lines(o); const total = saleTotal({ lines: all.filter((l) => l.p).map((l) => ({ productId: l.p!.id, item: l.p!.name, pieces: l.pieces, price: l.p!.price! })) }); const lost = all.some((l) => !l.p); return (
        <div key={o.id} className="order-card"><h3>{o.body.name}</h3><ul className="lines">{all.map((l, i) => <li key={i}><span>{l.p?.name ?? l.item}{!l.p && <small>{t("Daam nahi pata, alag se jodiye")}</small>}</span><b>{l.unit ? `${l.amount} ${t(LABEL[l.unit]!)}` : `× ${l.pieces}`}</b></li>)}</ul>
          <p className="grand">{rs(total)}{lost && " +"}</p><div className="acts">{([["cash", "Cash"], ["upi", "UPI"], ["khata", "Udhaar"]] as [Pay, string][]).map(([id, name]) => <button key={id} type="button" className={`btn small ${id === "cash" ? "main" : "quiet"}`} disabled={!total} onClick={() => give(o, id)}>{t(name)}</button>)}<button type="button" className="link" onClick={() => close(o.id)}>{t("Hatao")}</button></div></div>); })}</div>
      <p role="status">{note && t(note)}</p>
      <p className="fine">{t("Grahak QR scan karke bolta hai ki kya chahiye. Bikri tabhi likhi jati hai jab aap saamaan de kar cash, UPI ya udhaar dabate hain.")}</p>
      {code && <a className="btn quiet small" href={`/bolo/${code}${shop.book.own ? "#apni" : ""}`} target="_blank" rel="noreferrer">{t("Grahak ka page dekho")}</a>}
    </div>
  );
}

export function ReportPanel({ shop, onSay }: { shop: Shop; onSay: () => void }) {
  const { t } = useLang();
  const r = dayReport(shop);
  const wa = `https://wa.me/?text=${encodeURIComponent(reportText(r))}`;
  const { send } = useTile();
  useWords((text, heard) => {
    if (isSend(text)) { send(wa, heard); return true; }
    if (isRead(text) && text.trim().split(/\s+/).length <= 4) { onSay(); return true; }
    return false;
  });
  const rows: [string, string][] = [["Bikri", rs(r.total)], ["Cash", rs(r.cash)], ["UPI", rs(r.upi)], ["Udhaar", rs(r.credit)], ["Udhaar wapas aaya", rs(r.repaid)], ["Supplier ko diya", rs(r.paid)], ["Galle ka farak", r.gap === null ? t("Abhi nahi gina") : rs(r.gap)]];
  return (
    <div className="split">
      <dl className="tally">{rows.map(([k, v]) => <div key={k} data-gap={(k === "Galle ka farak" && !!r.gap) || undefined}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl>
      <div><h3>{t("Aaj maal par munafa")}</h3><p className="grand">{r.sales ? rs(r.profit) : "–"}</p>{r.unknown.length > 0 && <p>{t("Inka khareed bill nahi hai")}: {r.unknown.join(", ")}</p>}
        {r.best && <p>{t("Sabse zyada bika")}: {r.best.item}, {r.best.pieces}</p>}{r.next && <p>{t("Agla dena")}: {r.next.supplier}, {rs(r.next.amount)}</p>}
        <div className="acts"><button type="button" className="btn main" onClick={onSay}>{t("Bolkar sunao")}</button><a className="btn quiet" target="_blank" rel="noreferrer" href={wa}>{t("WhatsApp par bhejo")}</a></div>
        <p className="fine">{t("Sirf woh jo aaj likha gaya. Jo bikri nahi likhi, woh ismein nahi hai.")}</p></div>
    </div>
  );
}

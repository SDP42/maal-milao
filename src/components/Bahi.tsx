"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Frame from "@/components/app/Frame";
import Tay from "@/components/Tay";
import { useBays } from "@/components/app/useBays";
import { setWorld, useWorld } from "@/components/world/store";
import { useHost, type BahiPart } from "@/components/munshi/Host";
import type { Mode } from "@/components/munshi/useMunshi";
import Orb, { type OrbState } from "@/components/voice/Orb";
import { useLang } from "@/lib/i18n/local";
import { dues, getBook, getServerBook, incoming, owed, pay, resetBook, setFinished, subscribe, undoPay, type Delivery } from "@/lib/shop/book";
import { records } from "@/lib/shop/brief";
import { LABEL } from "@/lib/engine/loose";
import { keptBy } from "@/lib/shop/deals";
import { KIND_NAMES } from "@/lib/shop/feedback";

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const ORB: Record<Mode, OrbState> = { asleep: "idle", waiting: "listening", listening: "listening", thinking: "thinking", speaking: "speaking" };
const PARTS: [BahiPart, string][] = [["dena", "Dena hai"], ["maal", "Maal"], ["supplier", "Supplier"], ["grahak", "Grahak"]];
const NONE: never[] = [];
const TRY = ["Shree Traders ko kitna dena hai?", "Surf ka rate kya tha?", "Kya mangana hai?"];

function BillCard({ d, due }: { d: Delivery; due: number }) {
  const { t } = useLang();
  return (
    <details className="bill-card" id={d.id}>
      <summary><span><b>{d.supplier}</b><small>{d.billNumber ?? t("Bill number nahi")}, {day(d.at)}{d.sample && `, ${t("sample")}`}</small></span><span className="amt">{rs(d.agreed)}<small>{due ? `${rs(due)} ${t("baaki")}` : t("chuka diya")}</small></span></summary>
      <ul>{d.items.map((i) => <li key={i.item}><span>{i.item}</span><span>{i.pieces}{i.unit && ` ${t(LABEL[i.unit]!)}`} × {i.rate === null ? "?" : rs(i.rate)}</span></li>)}</ul>
      {d.issues.map((i, n) => <p key={n} className="issue">{i.kind === "short" ? `${i.item}: ${i.missing} ${t("kam nikle")}${i.rupees ? `, ${rs(i.rupees)}` : ""}` : i.kind === "rate_deal" ? `${i.item}: ${t("tay rate se zyada")}, +${rs(i.rupees ?? 0)}` : i.kind === "free_deal" ? `${i.item}: ${t("bola hua free nahi aaya")}` : i.kind === "over_order" ? `${i.item}: ${t("order se zyada aaya")}` : i.kind === "hand_back" ? `${i.item}: ${t("wapas kiya")}${i.rupees ? `, ${rs(i.rupees)}` : ""}` : i.kind === "old_claim" ? `${i.item}: ${t("pehle ka baaki ghataya")}, ${rs(i.rupees ?? 0)}` : i.kind === "rate_up" ? `${i.item}: ${t("rate badha")}, +${rs(i.rupees ?? 0)}` : `${i.item}: ${t("bill mein sawaal tha")}`}</p>)}
      {d.photo ? <Image src={d.photo} alt={`Bill ${d.billNumber ?? ""} from ${d.supplier}`} width={700} height={515} unoptimized /> : <p className="fine">{t("Is bill ki photo nahi hai.")}</p>}
    </details>
  );
}

/** How often the bill matched what the supplier had said. */
function Kept({ k }: { k: ReturnType<typeof keptBy> }) {
  const { t } = useLang();
  const all = [[k.kept, "nibhaya"], [k.fixed, "theek karaya"], [k.broken, "toota"]].filter(([n]) => n).map(([n, word]) => `${n} ${t(word as string)}`);
  return all.length ? <p><b>{t("Tay rate")}:</b> {all.join(", ")}{k.saved > 0 && `. ${rs(k.saved)} ${t("bacha")}`}</p> : null;
}

export default function Bahi() {
  const { m, bahi: part, setBahi: setPart, feedback: { list: feedback, code, saved } } = useHost();
  const { t, show } = useLang();
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const own = !!book.own;
  const lit = m.talk?.reply.lit ?? null;
  const bays = useBays(book);
  useWorld({ shot: part === "grahak" ? "door" : "shelves", free: "left", stacks: NONE, hasBill: false, bays, lit });
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [paid, setPaid] = useState<Delivery | null>(null);
  const [qr, setQr] = useState<{ svg: string; link: string } | null>(null);

  useEffect(() => {
    if (!code) return;
    const link = `${location.origin}/bolo/${code}${own ? "#apni" : ""}`;
    let live = true;
    void import("qrcode").then(async (q) => { const svg = await q.toString(link, { type: "svg", margin: 1, color: { dark: "#14211f", light: "#ffffff" } }); if (live) setQr({ svg, link }); });
    return () => { live = false; };
  }, [code, own]);

  const proof = [...new Set(m.talk?.reply.sources.map((x) => x.id))].flatMap((id) => book.deliveries.find((d) => d.id === id) ?? []);
  const owing = dues(book);
  const goods = incoming(book);
  const total = owing.reduce((n, d) => n + Math.round(d.amount * 100), 0) / 100;
  const wanted = feedback.filter((f) => f.kind === "not_found");
  const open = (id: string) => { flushSync(() => setPart("dena")); const el = document.getElementById(id) as HTMLDetailsElement | null; if (el) { el.open = true; el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); } };

  return (
    <Frame tab="/bahi">
      <h1>{t("Bahi se poochiye.")}</h1>
      <Orb state={ORB[m.mode]} level={m.level} onPress={() => void m.toggle()} label={t("Dabaiye, phir bolte rahiye")} />
      <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && m.mode !== "thinking") { void m.hear(typed.trim()); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} placeholder={t("Likhkar poochhiye")} aria-label={t("Likhkar poochhiye")} /><button className="btn quiet">{t("Poochho")}</button></form>
      {!m.talk && !own && <div className="tries">{TRY.map((q) => <button key={q} type="button" className="link" onClick={() => void m.hear(q, t(q))}>{t(q)}</button>)}</div>}
      {note && <p className="note" role="alert">{note}</p>}
      {m.talk && <div className="answer" role="status">{m.talk.q && <p className="q">“{m.talk.q}”</p>}<p className="a">{show(m.talk.reply.say)}</p>
        {proof.length > 0 && <div className="proof"><span>{t("Saboot")}</span>{proof.map((d) => <button key={d.id} type="button" className="link" onClick={() => open(d.id)}>{t("Bill")} {d.billNumber ?? d.supplier}</button>)}</div>}</div>}

      <div className="tabs" role="tablist" aria-label={t("Bahi")}>{PARTS.map(([id, name]) => <button key={id} role="tab" type="button" aria-selected={part === id} onClick={() => setPart(id)}>{t(name)}</button>)}</div>

      {part === "dena" && <section data-mark="dena" className="block" role="tabpanel">
        <p className="total"><span>{t("Kul dena hai")}</span><b>{rs(total)}</b></p>
        {paid && <p className="note" role="status">{paid.supplier}, {paid.billNumber}: {t("chuka diya likha.")} <button type="button" className="link" onClick={() => { undoPay(paid.id); setPaid(null); }}>{t("Wapas lo")}</button></p>}
        {!owing.length && <p>{t("Kisi ka kuch baaki nahi hai.")}</p>}
        {owing.map((o) => <div key={o.supplier} className="due"><div className="due-head"><b>{o.supplier}</b><b>{rs(o.amount)}</b></div><small>{o.next ? `${t("Aakhri tareekh")}: ${day(o.next)}` : t("Bill par tareekh nahi likhi thi")}</small>
          <div className="acts">{o.deliveries.map((d) => <button key={d.id} type="button" className="btn quiet" onClick={() => (pay(d) ? setPaid(d) : setNote(t("Save nahi hua.")))}>{d.billNumber ?? t("Bill")} {t("chuka diya")}</button>)}</div></div>)}
        <h2>{t("Sab bill")}</h2>{book.deliveries.filter((d) => !d.opening || d.agreed > 0).map((d) => <BillCard key={d.id} d={d} due={owed(book, d)} />)}
      </section>}

      {part === "maal" && <section data-mark="maal" className="block" role="tabpanel">
        <p>{t("Bill se jo maal aaya, woh yahan hai. Kitna bacha, woh Munshi batati hai.")}</p>
        <ul className="goods">{goods.map((g) => <li key={g.item} data-done={g.finished || undefined} onPointerEnter={() => setWorld({ lit: g.productId ?? g.item })} onPointerLeave={() => setWorld({ lit })}><div><b>{g.item}</b><small>{g.pieces} {g.unit && `${t(LABEL[g.unit]!)} `}{t("aaye")}, {day(g.at)}, {g.supplier}</small></div><button type="button" className="btn quiet" aria-pressed={g.finished} onClick={() => setFinished(g, !g.finished)}>{t("Khatam")}</button></li>)}</ul>
        {wanted.length > 0 && <div className="heard-from"><h3>{t("Grahak ne maanga, mila nahi")}</h3>{wanted.map((f) => <p key={f.id}>“{f.text}”{f.sample && <small> {t("sample")}</small>}</p>)}</div>}
      </section>}

      {part === "supplier" && <section data-mark="supplier" className="block" role="tabpanel">
        <h2>{t("Jo tay hua tha")}</h2><Tay />
        <h2>{t("Supplier ka record")}</h2>
        <p>{t("Yeh sirf aapki bahi ka record hai. Kam maal galti se bhi aa sakta hai.")}</p>
        {records(book).map((r) => <div key={r.supplier} className="record"><h3>{r.supplier}</h3>
          <dl><div><dt>{t("Delivery")}</dt><dd>{r.deliveries}</dd></div><div><dt>{t("Maal kam")}</dt><dd>{r.short}</dd></div><div><dt>{t("Pakda gaya")}</dt><dd>{rs(r.rupees)}</dd></div></dl>
          <Kept k={keptBy(book, r.supplier)} />
          {r.rates.map((x) => <p key={x.item + x.at}>{x.item}: {rs(x.from)} → {rs(x.to)}, {day(x.at)}</p>)}</div>)}
      </section>}

      {part === "grahak" && <section data-mark="grahak" className="block" role="tabpanel">
        {qr && <div className="qr"><div aria-hidden dangerouslySetInnerHTML={{ __html: qr.svg }} /><p>{t("Yeh QR counter par lagaiye. Grahak scan karke bolega. Naam ya number nahi poocha jaata.")} <a href={qr.link} target="_blank" rel="noreferrer">{t("Grahak ka page dekho")}</a></p></div>}
        {!saved && <p className="note">{t("Grahak ki baatein abhi thodi der hi rehti hain.")}</p>}
        <ul className="voices">{feedback.map((f) => <li key={f.id}><p>“{f.text}”</p><small>{t(KIND_NAMES[f.kind])}{f.item && `, ${f.item}`}{f.sample && `, ${t("sample")}`}</small></li>)}</ul>
      </section>}
      <p className="fine">{t("Bill aur hisaab isi phone mein rehte hain. Browser ka data saaf karne par mit jayenge.")} {own ? <Link className="link" href="/shuru">{t("Saamaan jodo")}</Link> : <button type="button" className="link" onClick={() => { if (confirm(t("Aapke likhe sab bill hat jayenge aur sample wapas aayega. Theek hai?"))) resetBook(); }}>{t("Sample par wapas")}</button>}</p>
    </Frame>
  );
}

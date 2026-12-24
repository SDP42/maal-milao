"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Frame from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { useBays } from "@/components/app/useBays";
import { setWorld, useWorld } from "@/components/world/store";
import { useFeedback } from "@/components/useFeedback";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { answer, planOffline, type Answer, type Plan } from "@/lib/shop/ask";
import { catalogue, dues, getBook, getServerBook, incoming, owed, pay, resetBook, setFinished, subscribe, undoPay, type Delivery } from "@/lib/shop/book";
import { records } from "@/lib/shop/brief";
import { KIND_NAMES } from "@/lib/shop/feedback";
import { matchProduct } from "@/lib/engine/match";

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
type Part = "dena" | "maal" | "supplier" | "grahak";
const PARTS: [Part, string][] = [["dena", "Dena hai"], ["maal", "Maal"], ["supplier", "Supplier"], ["grahak", "Grahak"]];
const NONE: never[] = [];
const TRY = ["Shree Traders ko kitna dena hai?", "Surf ka rate kya tha?", "Kya mangana hai?"];

function BillCard({ d, due }: { d: Delivery; due: number }) {
  return (
    <details className="bill-card" id={d.id}>
      <summary><span><b>{d.supplier}</b><small>{d.billNumber ?? "Bill number nahi"}, {day(d.at)}{d.sample && ", sample"}</small></span><span className="amt">{rs(d.agreed)}<small>{due ? `${rs(due)} baaki` : "chuka diya"}</small></span></summary>
      <ul>{d.items.map((i) => <li key={i.item}><span>{i.item}</span><span>{i.pieces} × {i.rate === null ? "?" : rs(i.rate)}</span></li>)}</ul>
      {d.issues.map((i, n) => <p key={n} className="issue">{i.kind === "short" ? `${i.item}: ${i.missing} kam nikle${i.rupees ? `, ${rs(i.rupees)}` : ""}` : i.kind === "rate_up" ? `${i.item}: rate badha, ${rs(i.rupees ?? 0)} zyada` : `${i.item}: bill mein sawaal tha`}</p>)}
      {d.photo ? <Image src={d.photo} alt={`Bill ${d.billNumber ?? ""} from ${d.supplier}`} width={700} height={515} unoptimized /> : <p className="fine">Is bill ki photo nahi hai.</p>}
    </details>
  );
}

export default function Bahi() {
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const own = !!book.own;
  const { list: feedback, code, saved } = useFeedback();
  const { voice } = usePrefs();
  const { speaking, say, quiet } = useSpeaker(voice === "silent");
  const [part, setPart] = useState<Part>("dena");
  const [lit, setLit] = useState<string | null>(null);
  const bays = useBays(book);
  useWorld({ shot: part === "grahak" ? "door" : "shelves", free: "left", stacks: NONE, hasBill: false, bays, lit });
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [reply, setReply] = useState<Answer | null>(null);
  const [paid, setPaid] = useState<Delivery | null>(null);
  const [qr, setQr] = useState<{ svg: string; link: string } | null>(null);

  useEffect(() => {
    if (!code) return;
    const link = `${location.origin}/bolo/${code}${own ? "#apni" : ""}`;
    let live = true;
    void import("qrcode").then(async (q) => { const svg = await q.toString(link, { type: "svg", margin: 1, color: { dark: "#14211f", light: "#ffffff" } }); if (live) setQr({ svg, link }); });
    return () => { live = false; };
  }, [code, own]);

  const ask = async (text: string) => {
    setQuestion(text);
    setNote("");
    setReply(null);
    setBusy(true);
    let plan: Plan = planOffline(text);
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text }) });
      if (r.ok) plan = (await r.json()).plan;
    } catch { /* the word check above still works offline */ }
    const found = answer(plan, getBook(), catalogue(getBook()));
    // The shelf that the answer is about lights up.
    setLit(plan.item ? matchProduct(plan.item, catalogue(getBook())).product?.id ?? null : null);
    setReply(found);
    setBusy(false);
    void say(found);
  };
  const { recording, start, stop, level } = useRecorder(async (clip) => {
    setBusy(true);
    try { await ask(await listen(clip)); } catch (e) { setNote((e as Error).message); setBusy(false); }
  }, setNote);

  const owing = dues(book);
  const goods = incoming(book);
  const total = owing.reduce((n, d) => n + Math.round(d.amount * 100), 0) / 100;
  const wanted = feedback.filter((f) => f.kind === "not_found");
  const open = (id: string) => { flushSync(() => setPart("dena")); const el = document.getElementById(id) as HTMLDetailsElement | null; if (el) { el.open = true; el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); } };

  return (
    <Frame tab="/bahi">
      <h1>Bahi se poochiye.</h1>
      <Orb state={recording ? "listening" : busy ? "thinking" : speaking ? "speaking" : "idle"} level={level} onPress={() => { if (recording) stop(); else { quiet(); void start(); } }} label="Dabaiye aur poochiye" />
      <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !busy) { quiet(); void ask(typed); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} placeholder="Ya likhiye" aria-label="Type your question" /><button className="btn quiet">Poocho</button></form>
      {!reply && !own && <div className="tries">{TRY.map((t) => <button key={t} type="button" className="link" disabled={busy} onClick={() => { quiet(); void ask(t); }}>{t}</button>)}</div>}
      {note && <p className="note" role="alert">{note}</p>}
      {reply && <div className="answer" role="status"><p className="q">“{question}”</p><p className="a">{reply.show}</p>
        {reply.sources.length > 0 && <div className="proof"><span>Saboot</span>{[...new Set(reply.sources)].map((id) => { const d = book.deliveries.find((x) => x.id === id); return d && <button key={id} type="button" className="link" onClick={() => open(id)}>Bill {d.billNumber ?? d.supplier}</button>; })}</div>}</div>}

      <div className="tabs" role="tablist" aria-label="Bahi">{PARTS.map(([id, name]) => <button key={id} role="tab" type="button" aria-selected={part === id} onClick={() => setPart(id)}>{name}</button>)}</div>

      {part === "dena" && <section className="block" role="tabpanel">
        <p className="total"><span>Kul dena hai</span><b>{rs(total)}</b></p>
        {paid && <p className="note" role="status">{paid.supplier}, {paid.billNumber}: chuka diya likha. <button type="button" className="link" onClick={() => { undoPay(paid.id); setPaid(null); }}>Wapas lo</button></p>}
        {!owing.length && <p>Kisi ka kuch baaki nahi hai.</p>}
        {owing.map((o) => <div key={o.supplier} className="due"><div className="due-head"><b>{o.supplier}</b><b>{rs(o.amount)}</b></div><small>{o.next ? `${day(o.next)} tak` : "Bill par tareekh nahi likhi thi"}</small>
          <div className="acts">{o.deliveries.map((d) => <button key={d.id} type="button" className="btn quiet" onClick={() => (pay(d) ? setPaid(d) : setNote("Save nahi hua."))}>{d.billNumber ?? "Bill"} chuka diya</button>)}</div></div>)}
        <h2>Sab bill</h2>{book.deliveries.filter((d) => !d.opening || d.agreed > 0).map((d) => <BillCard key={d.id} d={d} due={owed(book, d)} />)}
      </section>}

      {part === "maal" && <section className="block" role="tabpanel">
        <p>Shelf par aakhri baar aaya maal dikhta hai. Counter par kitna bika, woh yahan nahi likha jaata, isliye khatam hone par khud batana hai.</p>
        <ul className="goods">{goods.map((g) => <li key={g.item} data-done={g.finished || undefined} onPointerEnter={() => setWorld({ lit: g.productId ?? g.item })} onPointerLeave={() => setWorld({ lit })}><div><b>{g.item}</b><small>{g.pieces} aaye, {day(g.at)}, {g.supplier}</small></div><button type="button" className="btn quiet" aria-pressed={g.finished} onClick={() => setFinished(g, !g.finished)}>Khatam</button></li>)}</ul>
        {wanted.length > 0 && <div className="heard-from"><h3>Grahak ne maanga, mila nahi</h3>{wanted.map((f) => <p key={f.id}>“{f.text}”{f.sample && <small> sample</small>}</p>)}</div>}
      </section>}

      {part === "supplier" && <section className="block" role="tabpanel">
        <p>Yeh sirf aapki bahi ka record hai. Kam maal galti se bhi aa sakta hai.</p>
        {records(book).map((r) => <div key={r.supplier} className="record"><h3>{r.supplier}</h3>
          <dl><div><dt>Delivery</dt><dd>{r.deliveries}</dd></div><div><dt>Maal kam</dt><dd>{r.short}</dd></div><div><dt>Pakda gaya</dt><dd>{rs(r.rupees)}</dd></div></dl>
          {r.rates.map((x) => <p key={x.item + x.at}>{x.item}: {rs(x.from)} se {rs(x.to)}, {day(x.at)}</p>)}</div>)}
      </section>}

      {part === "grahak" && <section className="block" role="tabpanel">
        {qr && <div className="qr"><div aria-hidden dangerouslySetInnerHTML={{ __html: qr.svg }} /><p>Yeh QR counter par lagaiye. Grahak scan karke bolega. Naam ya number nahi poocha jaata. <a href={qr.link} target="_blank" rel="noreferrer">Grahak ka page dekho</a></p></div>}
        {!saved && <p className="note">Demo: grahak ki baatein abhi thodi der hi rehti hain. Database judna baaki hai.</p>}
        <ul className="voices">{feedback.map((f) => <li key={f.id}><p>“{f.text}”</p><small>{KIND_NAMES[f.kind]}{f.item && `, ${f.item}`}{f.sample && ", sample"}</small></li>)}</ul>
      </section>}
      <p className="fine">Bill aur hisaab isi phone mein rehte hain. Browser ka data saaf karne par mit jayenge. {own ? <Link className="link" href="/shuru">Saamaan jodo</Link> : <button type="button" className="link" onClick={() => { if (confirm("Aapke likhe sab bill hat jayenge aur sample wapas aayega. Theek hai?")) resetBook(); }}>Sample par wapas</button>}</p>
    </Frame>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useFeedback } from "@/components/useFeedback";
import { listen } from "@/components/voice/listen";
import Orb from "@/components/voice/Orb";
import { useRecorder } from "@/components/voice/useRecorder";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { answer, planOffline, type Answer, type Plan } from "@/lib/shop/ask";
import { dues, getBook, getServerBook, incoming, owed, pay, resetBook, setFinished, subscribe, undoPay, type Delivery } from "@/lib/shop/book";
import { KIND_NAMES } from "@/lib/shop/feedback";
import { PRODUCTS } from "@/lib/shop/sample";

const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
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
  const { list: feedback, code, saved } = useFeedback();
  const { speaking, say, quiet } = useSpeaker();
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState("");
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [reply, setReply] = useState<Answer | null>(null);
  const [paid, setPaid] = useState<Delivery | null>(null);
  const [qr, setQr] = useState<{ svg: string; link: string } | null>(null);

  useEffect(() => {
    if (!code) return;
    const link = `${location.origin}/bolo/${code}`;
    let live = true;
    void import("qrcode").then(async (q) => { const svg = await q.toString(link, { type: "svg", margin: 1, color: { dark: "#1b1420", light: "#fff8e7" } }); if (live) setQr({ svg, link }); });
    return () => { live = false; };
  }, [code]);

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
    const found = answer(plan, getBook(), PRODUCTS);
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
  const open = (id: string) => { const el = document.getElementById(id) as HTMLDetailsElement | null; if (el) { el.open = true; el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); } };

  return (
    <main className="bahi">
      <header className="bahi-top"><Link href="/" className="mark">माल मिलाओ</Link><Link href="/dukaan" className="sign small">Nayi delivery</Link></header>
      <section className="ask-panel">
        <h1>Bahi se poochiye</h1>
        <Orb state={recording ? "listening" : busy ? "thinking" : speaking ? "speaking" : "idle"} level={level} onPress={() => { if (recording) stop(); else { quiet(); void start(); } }} label="Dabaiye aur poochiye" />
        <form className="type" onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !busy) { quiet(); void ask(typed); setTyped(""); } }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} placeholder="Ya type kijiye" aria-label="Type your question" /><button>Poocho</button></form>
        <div className="tries">{TRY.map((t) => <button key={t} type="button" className="soft" disabled={busy} onClick={() => { quiet(); void ask(t); }}>{t}</button>)}</div>
        {note && <p className="note" role="alert">{note}</p>}
        {reply && <div className="answer" role="status"><p className="q">“{question}”</p><p className="a">{reply.show}</p>
          {reply.sources.length > 0 && <div className="proof"><span>Saboot:</span>{[...new Set(reply.sources)].map((id) => { const d = book.deliveries.find((x) => x.id === id); return d && <button key={id} type="button" className="soft" onClick={() => open(id)}>{d.billNumber ?? d.supplier}</button>; })}</div>}</div>}
      </section>

      <div className="bahi-grid">
        <section><h2>Dena hai <span>{rs(total)}</span></h2>
          {paid && <p className="note" role="status">{paid.supplier}, {paid.billNumber}: chuka diya likha. <button type="button" className="undo" onClick={() => { undoPay(paid.id); setPaid(null); }}>Wapas lo</button></p>}
          {!owing.length && <p>Kisi ka kuch baaki nahi hai.</p>}
          {owing.map((o) => <div key={o.supplier} className="due"><div className="due-head"><b>{o.supplier}</b><b>{rs(o.amount)}</b></div><p>{o.next ? `Pehla bill ${day(o.next)} tak` : "Bill par tareekh nahi likhi thi"}</p>
            {o.deliveries.map((d) => <button key={d.id} type="button" className="soft" onClick={() => (pay(d) ? setPaid(d) : setNote("Save nahi hua."))}>{d.billNumber ?? "Bill"}: {rs(owed(book, d))} chuka diya</button>)}</div>)}
        </section>
        <section><h2>Maal jo aaya</h2><p className="fine">Yeh stock ki ginti nahi hai. Counter par kya bika, woh yahan nahi likha jaata.</p>
          <ul className="goods">{goods.map((g) => <li key={g.item} data-done={g.finished || undefined}><span><b>{g.item}</b><small>{g.pieces} aaye, {day(g.at)}, {g.supplier}</small></span><button type="button" className="soft" aria-pressed={g.finished} onClick={() => setFinished(g, !g.finished)}>{g.finished ? "Mangana hai" : "Khatam"}</button></li>)}</ul>
          {wanted.length > 0 && <div className="said"><h3>Grahak ne maanga, mila nahi</h3>{wanted.map((f) => <p key={f.id}>“{f.text}”{f.sample && <small> sample</small>}</p>)}</div>}
        </section>
        <section><h2>Sab bill</h2>{book.deliveries.map((d) => <BillCard key={d.id} d={d} due={owed(book, d)} />)}</section>
        <section><h2>Grahak ki baat</h2>
          {qr && <div className="qr"><div aria-hidden dangerouslySetInnerHTML={{ __html: qr.svg }} /><p>Yeh QR counter par lagaiye. Grahak scan karke bolega, naam ya number nahi poocha jaata. <a href={qr.link} target="_blank" rel="noreferrer">Grahak ka page kholiye</a></p></div>}
          {!saved && <p className="note">Demo: abhi grahak ki baatein thodi der ke liye hi rehti hain. Database judna baaki hai.</p>}
          <ul className="voices">{feedback.map((f) => <li key={f.id} data-kind={f.kind}><small>{KIND_NAMES[f.kind]}{f.item && `, ${f.item}`}{f.sample && ", sample"}</small><p>“{f.text}”</p></li>)}</ul>
        </section>
      </div>
      <p className="fine foot">Bill aur hisaab isi phone mein rehte hain. Browser ka data saaf karne par mit jayenge. <button type="button" onClick={() => { if (confirm("Aapke likhe sab bill hat jayenge aur sample wapas aayega. Theek hai?")) resetBook(); }}>Sample par wapas</button></p>
    </main>
  );
}

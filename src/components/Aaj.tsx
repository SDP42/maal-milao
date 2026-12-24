"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Frame from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { useBays } from "@/components/app/useBays";
import { useInbox } from "@/components/app/useInbox";
import { useFeedback } from "@/components/useFeedback";
import { useSpeaker } from "@/components/voice/useSpeaker";
import { useWorld } from "@/components/world/store";
import { getBook, getServerBook, subscribe } from "@/lib/shop/book";
import { brief, orders, orderText } from "@/lib/shop/brief";
import { ANSWERS } from "@/lib/shop/inbox";
import { PRODUCTS } from "@/lib/shop/sample";

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const NONE: never[] = [];

export default function Aaj() {
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const { list: feedback } = useFeedback();
  const inbox = useInbox();
  const { voice } = usePrefs();
  const { speaking, say, quiet } = useSpeaker(voice === "silent");
  const [now, setNow] = useState<Date | null>(null);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [copied, setCopied] = useState(false);
  const bays = useBays(book);
  useWorld({ shot: "lane", free: "left", stacks: NONE, hasBill: false, bays, lit: null });
  useEffect(() => { const t = setTimeout(() => setNow(new Date()), 0); return () => clearTimeout(t); }, []);

  const line = useMemo(() => (now ? brief(book, feedback, inbox.counts.length, PRODUCTS, now) : null), [book, feedback, inbox.counts.length, now]);
  const list = useMemo(() => orders(book, feedback).map((o) => ({ ...o, lines: o.lines.map((l) => ({ ...l, pieces: edits[l.item] ?? l.pieces })) })), [book, feedback, edits]);
  const helperLink = inbox.countCode ? `/gino/${inbox.countCode}` : null;

  return (
    <Frame tab="/aaj">
      <div className="hello">
        <p className="date">{now?.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" }) ?? "\u00a0"}</p>
        <h1>{line?.show ?? "\u00a0"}</h1>
        <button type="button" className="btn" disabled={!line || voice === "silent"} onClick={() => (speaking ? quiet() : line && void say(line))}>{speaking ? "Bas" : "Sunao"}</button>
      </div>

      {inbox.counts.length > 0 && <section className="block"><h2>Helper ki ginti</h2>
        {inbox.counts.map((c) => <div className="row" key={c.id}><div><b>{c.body.name}</b><small>{c.body.lines.map((l) => `${l.spoken} ${l.quantity ?? "?"}`).join(", ")}</small></div><Link className="btn quiet" href={`/dukaan?ginti=${c.id}`}>{clock(c.at)} ki ginti kholo</Link></div>)}
      </section>}

      {inbox.replies.length > 0 && <section className="block"><h2>Supplier ka jawab</h2>
        {inbox.replies.map((r) => <div className="row" key={r.id}><div><b>{ANSWERS[r.body.answer]}</b><small>Bill {r.body.bill || "?"}, {clock(r.at)}{r.body.text && `: “${r.body.text}”`}</small></div></div>)}
      </section>}

      <section className="block"><h2>Kya mangana hai</h2>
        {!list.length && <p>Kuch khatam nahi likha hai. <Link href="/bahi">Bahi</Link> mein jis maal par “Khatam” dabayenge, woh yahan aayega.</p>}
        {list.map((o) => <div key={o.supplier} className="order"><h3>{o.supplier}</h3>
          <ul>{o.lines.map((l) => <li key={l.item}><div>{l.item}<small>{l.why}. Pichhli baar {book.deliveries.flatMap((d) => d.items).find((i) => i.item === l.item)?.pieces ?? "?"} aaye the.</small></div><input className="num" type="number" min={0} inputMode="numeric" aria-label={`Order quantity of ${l.item}`} value={l.pieces} onChange={(e) => setEdits((x) => ({ ...x, [l.item]: Math.max(0, Number(e.target.value)) }))} /></li>)}</ul>
          <a className="btn quiet" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(orderText(o))}`}>WhatsApp par bhejo</a></div>)}
      </section>

      <section className="block"><h2>Helper se ginwao</h2>
        <p>Helper apne phone par ginta hai. Use na rate dikhta hai, na bill. Ginti yahan aati hai, manzoori aap dete hain.</p>
        {helperLink && <div className="acts"><Link className="btn quiet" href={helperLink} target="_blank">Helper ka page dekho</Link><button type="button" className="btn quiet" onClick={async () => { try { await navigator.clipboard.writeText(location.origin + helperLink); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copy ho gaya" : "Link copy karo"}</button></div>}
      </section>
      <Link href="/dukaan" className="btn main wide">Nayi delivery gino</Link>
    </Frame>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { orderText, records, type Order } from "@/lib/shop/brief";
import { dues, getBook, incoming, pay, suppliersOf, undoPay, type Pay } from "@/lib/shop/book";
import { KIND_NAMES } from "@/lib/shop/feedback";
import { ANSWERS, type Inbox } from "@/lib/shop/inbox";
import { accounts, addCredit, addSale, closeCash, dayOf, saleTotal, setShelf, stock, today, undo } from "@/lib/shop/till";
import { outlook, type Shop } from "@/lib/agent/tools";
import { MODEL_NAMES } from "@/lib/ml/forecast";
import { waitText } from "./useModel";
import { useLang } from "@/lib/i18n/local";

export const rs = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const PAYS: [Pay, string][] = [["cash", "Cash"], ["upi", "UPI"], ["khata", "Udhaar"]];

function Step({ value, onChange, name }: { value: number; onChange: (n: number) => void; name: string }) {
  return <span className="step"><button type="button" aria-label={`${name} −1`} onClick={() => onChange(Math.max(0, value - 1))}>−</button><b>{value}</b><button type="button" aria-label={`${name} +1`} onClick={() => onChange(value + 1)}>+</button></span>;
}

export function SalesPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [how, setHow] = useState<Pay>("cash");
  const [who, setWho] = useState("");
  const [note, setNote] = useState("");
  const lines = shop.products.filter((p) => cart[p.id] && p.price).map((p) => ({ productId: p.id, item: p.name, pieces: cart[p.id], price: p.price! }));
  const sales = (shop.book.sales ?? []).filter((s) => dayOf(s.at) === dayOf(shop.now)).slice(0, 12);
  const save = () => {
    const customer = who.trim() || null;
    if (how === "khata" && !customer) return setNote("Kiske khaate mein?");
    setNote(addSale(lines, how, how === "khata" ? customer : null) ? "Likh diya." : "Phone mein jagah nahi hai.");
    setCart({}); setWho("");
  };
  return (
    <div className="split">
      <div><h3>{t("Kya bika?")}</h3>
        <ul className="lines">{shop.products.map((p) => <li key={p.id}><span>{p.name}<small>{rs(p.price ?? 0)}</small></span><Step name={p.name} value={cart[p.id] ?? 0} onChange={(n) => setCart((c) => ({ ...c, [p.id]: n }))} /></li>)}</ul>
      </div>
      <div><h3>{t("Kaise diya?")}</h3>
        <div className="choose" role="group">{PAYS.map(([id, name]) => <button type="button" key={id} aria-pressed={how === id} onClick={() => setHow(id)}>{t(name)}</button>)}</div>
        {how === "khata" && <label className="field">{t("Grahak ka naam")}<input value={who} maxLength={40} onChange={(e) => setWho(e.target.value)} list="customers" /><datalist id="customers">{accounts(shop.book).map((a) => <option key={a.customer} value={a.customer} />)}</datalist></label>}
        <p className="grand">{rs(saleTotal({ lines }))}</p>
        <button type="button" className="btn main wide" disabled={!lines.length} onClick={save}>{t("Likh do")}</button>
        <p role="status">{note && t(note)}</p>
        {sales.length > 0 && <><h3>{t("Aaj likhi hui bikri")}</h3><ul className="lines">{sales.map((s) => <li key={s.id}><span>{s.lines.map((l) => `${l.item} × ${l.pieces}`).join(", ")}<small>{clock(s.at)}, {s.pay === "khata" ? s.customer : t(s.pay === "upi" ? "UPI" : "Cash")}</small></span><b>{rs(saleTotal(s))}</b><button type="button" className="link" onClick={() => undo(s.id)}>{t("Hatao")}</button></li>)}</ul></>}
      </div>
    </div>
  );
}

export function KhataPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [amount, setAmount] = useState<Record<string, string>>({});
  const list = accounts(shop.book);
  if (!list.length) return <p>{t("Kisi par udhaar nahi hai.")}</p>;
  return <ul className="lines">{list.map((a) => {
    const n = Math.round(Number(amount[a.customer] ?? "") * 100) / 100;
    return <li key={a.customer} className="tall"><span><b>{a.customer}</b><small>{a.entries.slice(-3).map((e) => `${day(e.at)}: ${e.amount < 0 ? "−" : "+"}${rs(Math.abs(e.amount))}`).join("   ")}</small></span><b className="fig">{rs(a.amount)}</b>
      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (n > 0 && addCredit(a.customer, -n)) setAmount((x) => ({ ...x, [a.customer]: "" })); }}><input type="number" min={1} max={a.amount} step="any" inputMode="decimal" aria-label={`${a.customer}: ${t("Kitna wapas diya?")}`} placeholder={t("Kitna wapas diya?")} value={amount[a.customer] ?? ""} onChange={(e) => setAmount((x) => ({ ...x, [a.customer]: e.target.value }))} /><button className="btn quiet small" disabled={!(n > 0)}>{t("Likh do")}</button></form>
      <a className="link" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Namaste ${a.customer} ji, dukaan ke khaate mein ${rs(a.amount)} baaki hain. Jab suvidha ho tab de dijiyega. Dhanyavaad.`)}`}>{t("WhatsApp par yaad dilao")}</a></li>;
  })}</ul>;
}

export function StockPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const rows = useMemo(() => outlook(shop), [shop]);
  const counts = stock(shop.book, shop.products);
  const m = shop.model;
  const [pick, setPick] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const shown = pick ?? rows[0]?.productId;
  const curve = m && shown ? m.forecast(shown, 14) : null;
  const top = curve ? Math.max(...curve.daily, 1) : 1;
  return (
    <div className="split">
      <ul className="lines">{counts.map((s) => {
        const o = rows.find((r) => r.productId === s.productId);
        const n = Number(draft[s.productId]);
        return <li key={s.productId} data-on={shown === s.productId || undefined}><button type="button" className="pick" onClick={() => setPick(s.productId)}><b>{s.item}</b><small>{!o ? t(waitText(shop.book)) : o.days === null ? t("Do hafte se zyada chalega") : !s.pieces ? t("Khatam") : o.days === 0 ? t("Aaj khatam ho sakta hai") : `~${o.days} ${t("din chalega")}`}</small></button>
          <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (draft[s.productId] && Number.isInteger(n) && n >= 0 && setShelf(s.productId, n)) setDraft((d) => ({ ...d, [s.productId]: "" })); }}><input type="number" min={0} inputMode="numeric" className="num" aria-label={`${s.item}: ${t("Shelf ki ginti")}`} placeholder={String(s.pieces)} value={draft[s.productId] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [s.productId]: e.target.value }))} />{draft[s.productId] && <button className="btn quiet small">{t("Sahi karo")}</button>}</form></li>;
      })}</ul>
      <div><h3>{t("Agle 14 din ki bikri ka andaaza")}</h3>
        <p>{counts.find((s) => s.productId === shown)?.item}</p>
        {curve ? <div className="curve" role="img" aria-label={curve.daily.map((d) => d.toFixed(1)).join(", ")}>{curve.daily.map((d, i) => <i key={i} style={{ height: `${(d / top) * 100}%` }} title={d.toFixed(1)} />)}</div> : <p>{t("Seekh rahi hoon")}</p>}
        {m && m.averageOf && <p className="fine">{t("Aapki apni bikri ka ausat, itne din ka")}: {m.averageOf}</p>}
        {m?.winner && m.test && <p className="fine">{t("Phone par hi seekha gaya model")}: {MODEL_NAMES[m.winner]}. {t("Aakhri 21 din chhupakar jaancha: hafte ke andaaze mein galti")} {(m.test[m.winner].weekWape * 100).toFixed(1)}%. {!shop.book.own && t("Bikri ka itihaas namoona hai, asli dukaan ka nahi.")}</p>}
      </div>
    </div>
  );
}

export function DuesPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [paid, setPaid] = useState<string | null>(null);
  const list = dues(shop.book);
  const past = records(shop.book);
  return (
    <div className="split">
      <div>{!list.length && <p>{t("Kisi supplier ko dena baaki nahi hai.")}</p>}
        <ul className="lines">{list.flatMap((d) => d.deliveries.map((x) => <li key={x.id}><span><b>{d.supplier}</b><small>Bill {x.billNumber ?? "?"}{x.due && `, ${day(x.due)} ${t("tak")}`}</small></span><b className="fig">{rs(x.agreed)}</b><button type="button" className="btn quiet small" onClick={() => { if (pay(x)) setPaid(x.id); }}>{t("De diya")}</button></li>))}</ul>
        {paid && <p role="status">{t("Likh diya.")} <button type="button" className="link" onClick={() => { undoPay(paid); setPaid(null); }}>{t("Wapas lo")}</button></p>}
        <p className="fine">{t("App paise nahi bhejta. Aap dete hain, yahan sirf likha jata hai.")}</p>
      </div>
      <div><h3>{t("Supplier ka record")}</h3><ul className="lines">{past.map((r) => <li key={r.supplier}><span><b>{r.supplier}</b><small>{r.deliveries} delivery, {r.short} {t("mein maal kam")}{r.rupees > 0 && `, ${rs(r.rupees)}`}</small></span></li>)}</ul><Link className="link" href="/bahi">{t("Poori bahi kholo")}</Link></div>
    </div>
  );
}

export interface PlanOrder extends Order { known: boolean }
/** Forecast plus finished items, grouped by whoever brought each item last. */
export function plan(shop: Shop): PlanOrder[] {
  const from = incoming(shop.book);
  const list: PlanOrder[] = [];
  for (const o of outlook(shop).filter((x) => x.order > 0)) {
    const supplier = from.find((i) => i.productId === o.productId)?.supplier;
    const line = { item: o.item, productId: o.productId, pieces: o.order, why: !o.pieces ? "0" : o.days === null ? "" : String(Math.max(1, o.days)) };
    const row = list.find((x) => x.supplier === (supplier ?? "Supplier"));
    if (row) row.lines.push(line); else list.push({ supplier: supplier ?? "Supplier", known: !!supplier, lines: [line] });
  }
  return list.sort((a, b) => Number(b.known) - Number(a.known));
}

export function OrdersPanel({ shop, onCall }: { shop: Shop; onCall: (supplier: string, message: string) => void }) {
  const { t } = useLang();
  const [edit, setEdit] = useState<Record<string, number>>({});
  const list = useMemo(() => plan(shop), [shop]).map((o) => ({ ...o, lines: o.lines.map((l) => ({ ...l, pieces: edit[l.item] ?? l.pieces })) }));
  if (!list.length) return <p>{t(shop.model ? "Is hafte ka maal kaafi hai." : waitText(shop.book))}</p>;
  return <div className="split">{list.map((o) => <div key={o.supplier}><h3>{o.known ? o.supplier : t("Supplier abhi tay nahi")}</h3>
    <ul className="lines">{o.lines.map((l) => <li key={l.item}><span>{l.item}<small>{l.why === "" ? "" : l.why === "0" ? t("Khatam") : `~${l.why} ${t("din chalega")}`}</small></span><Step name={l.item} value={l.pieces} onChange={(n) => setEdit((e) => ({ ...e, [l.item]: n }))} /></li>)}</ul>
    <div className="acts"><a className="btn main small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(orderText(o))}`}>{t("WhatsApp par bhejo")}</a><button type="button" className="btn quiet small" onClick={() => onCall(o.supplier, `Yeh maal chahiye: ${o.lines.filter((l) => l.pieces > 0).map((l) => `${l.item} ${l.pieces}`).join(", ")}.`)}>{t("Phone lagao")}</button></div></div>)}
    <p className="fine">{t("Ginti = hafte ki bikri ka upari andaaza, minus shelf ka maal. Namoona bikri par bana hai, bhejne se pehle dekh lijiye.")}</p></div>;
}

export function CustomersPanel({ shop, code }: { shop: Shop; code: string | null }) {
  const { t } = useLang();
  return (
    <div className="split">
      <ul className="lines">{shop.feedback.slice(0, 8).map((f) => <li key={f.id} className="tall"><span><b>“{f.text}”</b><small>{t(KIND_NAMES[f.kind])}{f.item && `, ${f.item}`}, {day(f.at)}{f.sample && `, ${t("namoona")}`}</small></span></li>)}</ul>
      <div><h3>{t("Grahak ki awaaz")}</h3><p>{t("Grahak counter ka QR scan karke bolta hai. Naam ya number nahi maanga jata.")}</p><div className="acts">{code && <Link className="btn quiet small" href={`/bolo/${code}`} target="_blank">{t("Grahak ka page dekho")}</Link>}<Link className="btn quiet small" href="/bahi">{t("QR dikhao")}</Link></div></div>
    </div>
  );
}

const NOTES = [500, 200, 100, 50, 20, 10];
export function CashPanel({ shop }: { shop: Shop }) {
  const { t } = useLang();
  const [open, setOpen] = useState("");
  const [have, setHave] = useState<Record<number, string>>({});
  const [coins, setCoins] = useState("");
  const [saved, setSaved] = useState(false);
  const d = today(shop.book, dayOf(shop.now));
  const n = (s: string | undefined) => Math.max(0, Number(s) || 0);
  const counted = NOTES.reduce((a, v) => a + v * Math.floor(n(have[v])), 0) + n(coins);
  const expected = Math.round((n(open) + d.expectedCash) * 100) / 100;
  const gap = Math.round((counted - expected) * 100) / 100;
  const last = shop.book.cash?.[0];
  return (
    <div className="split">
      <div><h3>{t("Notes ginkar likhiye")}</h3><div className="notes">{NOTES.map((v) => <label key={v}><b>₹{v}</b><input type="number" min={0} inputMode="numeric" value={have[v] ?? ""} onChange={(e) => { setSaved(false); setHave((h) => ({ ...h, [v]: e.target.value })); }} /></label>)}<label><b>{t("Sikke ₹")}</b><input type="number" min={0} inputMode="decimal" value={coins} onChange={(e) => setCoins(e.target.value)} /></label></div></div>
      <div><label className="field inline">{t("Subah galle mein kitna tha?")}<input type="number" min={0} inputMode="decimal" value={open} onChange={(e) => { setSaved(false); setOpen(e.target.value); }} /></label>
        <dl className="tally"><div><dt>{t("Hisaab se")}</dt><dd>{rs(expected)}</dd></div><div><dt>{t("Gina")}</dt><dd>{rs(counted)}</dd></div><div data-gap={counted > 0 && gap !== 0 || undefined}><dt>{t("Farak")}</dt><dd>{counted ? rs(gap) : "–"}</dd></div></dl>
        <button type="button" className="btn main wide" disabled={!counted || saved} onClick={() => setSaved(closeCash(expected, counted))}>{t(saved ? "Likh diya." : "Aaj ka cash band karo")}</button>
        <p className="fine">{t("Hisaab mein sirf likhi hui bikri aur wapas aaya udhaar hai. Farak ka matlab chori nahi, shayad koi bikri likhna reh gaya.")}{last && ` ${day(last.at)}: ${rs(last.counted - last.expected)}.`}</p></div>
    </div>
  );
}

export function HelperPanel({ inbox }: { inbox: Inbox & { countCode: string | null } }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  const link = inbox.countCode ? `/gino/${inbox.countCode}${getBook().own ? "#apni" : ""}` : null;
  return (
    <div className="split">
      <div><h3>{t("Helper ki ginti")}</h3>{!inbox.counts.length && <p>{t("Abhi koi ginti nahi aayi.")}</p>}
        <ul className="lines">{inbox.counts.map((c) => <li key={c.id}><span><b>{c.body.name}</b><small>{c.body.lines.map((l) => `${l.spoken} ${l.quantity ?? "?"}`).join(", ")}, {clock(c.at)}</small></span><Link className="btn quiet small" href={`/dukaan?ginti=${c.id}`}>{t("Kholo")}</Link></li>)}</ul>
        {inbox.replies.length > 0 && <><h3>{t("Supplier ka jawab")}</h3><ul className="lines">{inbox.replies.map((r) => <li key={r.id}><span><b>{t(ANSWERS[r.body.answer])}</b><small>Bill {r.body.bill || "?"}, {clock(r.at)}{r.body.text && `: “${r.body.text}”`}</small></span></li>)}</ul></>}
      </div>
      <div><p>{t("Helper apne phone par ginta hai. Use na rate dikhta hai, na bill.")}</p>{link && <div className="acts"><Link className="btn quiet small" href={link} target="_blank">{t("Helper ka page dekho")}</Link><button type="button" className="btn quiet small" onClick={async () => { try { await navigator.clipboard.writeText(location.origin + link); setCopied(true); } catch { setCopied(false); } }}>{t(copied ? "Copy ho gaya" : "Link copy karo")}</button></div>}</div>
    </div>
  );
}

export interface CallDraft { supplier: string; message: string }
interface Said { who: "agent" | "supplier"; text: string }
const LIVE = new Set(["initiated", "in-progress", "processing"]);
export function CallPanel({ shop, draft, onSay }: { shop: Shop; draft: CallDraft | null; onSay: (text: string) => void }) {
  const { t } = useLang();
  const suppliers = suppliersOf(shop.book);
  const [supplier, setSupplier] = useState(draft?.supplier ?? suppliers[0] ?? "");
  const [message, setMessage] = useState(draft?.message ?? "Kal ki delivery kab tak aayegi?");
  const [line, setLine] = useState<{ ready: boolean; people: string[] } | null>(null);
  const [person, setPerson] = useState(0);
  const [pin, setPin] = useState("");
  const [call, setCall] = useState<{ id: string; status: string; said: Said[] } | null>(null);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  useEffect(() => { let live = true; void fetch("/api/call").then((r) => r.json()).then((x) => { if (live) setLine({ ready: !!x.ready, people: x.people ?? [] }); }).catch(() => { if (live) setLine({ ready: false, people: [] }); }); return () => { live = false; }; }, []);
  const id = call?.id;
  const going = !!call && LIVE.has(call.status);
  useEffect(() => {
    if (!id || !going) return;
    const timer = setInterval(async () => {
      try { const r = await fetch(`/api/call?id=${id}`, { headers: { "x-call-pin": pin } }); if (r.ok) { const x = await r.json(); setCall({ id, status: x.status, said: x.transcript }); } } catch { /* tries again */ }
    }, 2500);
    return () => clearInterval(timer);
  }, [id, going, pin]);
  const words = `Namaste, main Maal Milao ki AI sahayak hoon, dukaan ki taraf se bol rahi hoon. ${message}`;
  const dial = async () => {
    setSure(false); setError("");
    try {
      const r = await fetch("/api/call", { method: "POST", headers: { "Content-Type": "application/json", "x-call-pin": pin }, body: JSON.stringify({ person, supplier, message }) });
      const x = await r.json();
      if (!r.ok) return setError(x.error ?? "Call nahi laga.");
      setCall({ id: x.id, status: "initiated", said: [] });
    } catch { setError("Internet nahi mila."); }
  };
  return (
    <div className="split">
      <div>
        <label className="field">{t("Kise?")}<select value={supplier} onChange={(e) => setSupplier(e.target.value)}>{[...new Set([supplier, ...suppliers])].filter(Boolean).map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="field">{t("Kya kehna hai?")}<textarea rows={3} maxLength={500} value={message} onChange={(e) => { setMessage(e.target.value); setSure(false); }} /></label>
        <p className="script">“{words}”</p>
      </div>
      <div>
        {line && !line.ready && <><h3>{t("Rehearsal")}</h3><p>{t("Phone number abhi juda nahi hai, isliye koi call nahi jayega. Munshi kya bolegi, yeh sun lijiye.")}</p><button type="button" className="btn main" disabled={!message.trim()} onClick={() => onSay(words)}>{t("Rehearsal suno")}</button></>}
        {line?.ready && !call && <><label className="field">{t("Team ka phone")}<select value={person} onChange={(e) => setPerson(Number(e.target.value))}>{line.people.map((p, i) => <option key={p} value={i}>{p}</option>)}</select></label>
          <label className="field">PIN<input type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} /></label>
          {sure ? <div className="acts"><button type="button" className="btn main" onClick={dial}>{t("Haan, call karo")}</button><button type="button" className="btn quiet" onClick={() => setSure(false)}>{t("Nahi")}</button></div> : <button type="button" className="btn main" disabled={!pin || !message.trim()} onClick={() => setSure(true)}>{t("Phone lagao")}</button>}
          <p className="fine">{t("Demo mein call sirf team ke phone par jata hai.")}</p></>}
        {call && <><h3>{t(going ? "Call chal raha hai" : call.status === "done" ? "Call poora hua" : "Call nahi laga")}</h3><ul className="chat">{call.said.map((s, i) => <li key={i} data-who={s.who}>{s.text}</li>)}</ul>{!going && <button type="button" className="btn quiet small" onClick={() => setCall(null)}>{t("Naya call")}</button>}</>}
        {error && <p role="alert">{t(error)}</p>}
      </div>
    </div>
  );
}

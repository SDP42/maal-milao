"use client";

import { LIVE_LANGS } from "@/lib/agent/voice";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Bar } from "@/components/app/Frame";
import { usePrefs } from "@/components/app/prefs";
import { useInbox } from "@/components/app/useInbox";
import Halo from "@/components/munshi/Halo";
import { CallPanel, CashPanel, CustomersPanel, DuesPanel, HelperPanel, KhataPanel, OrdersPanel, plan, rs, SalesPanel, StockPanel, type CallDraft } from "@/components/munshi/Panels";
import { ExpiryPanel, ProfitPanel, ReportPanel, RequestsPanel } from "@/components/munshi/MorePanels";
import { Beam, JobRow, JobsPanel, Work } from "@/components/munshi/Work";
import Room from "@/components/munshi/Room";
import { useModel, waitText } from "@/components/munshi/useModel";
import { useMunshi, type Mode } from "@/components/munshi/useMunshi";
import { useFeedback } from "@/components/useFeedback";
import { useWorld, type Bay, type Shot } from "@/components/world/store";
import type { Wish } from "@/lib/agent/contact";
import { hindiName, outlook, type Shop } from "@/lib/agent/tools";
import { JOBS } from "@/lib/agent/jobs";
import { JOB_IDS, type JobId, type Panel, type Tool } from "@/lib/agent/types";
import { RTL } from "@/lib/i18n/langs";
import { useLang } from "@/lib/i18n/local";
import { advise } from "@/lib/shop/advice";
import { catalogue, dues, getBook, getServerBook, subscribe } from "@/lib/shop/book";
import { brief, daysTo } from "@/lib/shop/brief";
import { atRisk, expiring } from "@/lib/shop/expiry";
import { profit, withPrices } from "@/lib/shop/profit";
import { dayReport, reportLine } from "@/lib/shop/report";
import { accounts, dayOf, stock, today } from "@/lib/shop/till";
import type { Line } from "@/lib/speech/lines";

/** Loaded only when someone chooses it, so weak phones never download it. */
const Live = dynamic(() => import("@/components/munshi/Live"), { ssr: false });

type Open = Panel | "helper";
const NONE: never[] = [];
const SHOTS: Partial<Record<Open, Shot>> = { stock: "shelves", expiry: "shelves", profit: "scale", requests: "door", report: "night", orders: "shelves", customers: "door", call: "lane", cash: "count", sales: "count", helper: "count" };
const TITLES: Record<Open, string> = { sales: "Bikri", khata: "Udhaar khata", stock: "Shelf aur andaaza", dues: "Supplier ko dena", suppliers: "Supplier ko dena", orders: "Kya mangana hai", customers: "Grahak ki awaaz", cash: "Cash milao", call: "Supplier ko phone", helper: "Helper", profit: "Munafa", expiry: "Expiry", requests: "Grahak ke order", report: "Aaj ka hisaab", jobs: "Munshi ke kaam" };
const SAYS: Record<Mode, string> = { asleep: "Dabaiye, phir bolte rahiye", waiting: "Sun rahi hoon. “Munshi” bolkar poochhiye", listening: "Haan, boliye", thinking: "Dekh rahi hoon", speaking: "Bol rahi hoon. Beech mein tok sakte hain" };
const LOOKED: Record<Tool, string> = { dashboard: "dashboard", dues: "supplier ka hisaab", last_rate: "purane bill", last_delivery: "delivery", problems: "bill ke farak", stock: "shelf", forecast: "bikri ka andaaza", order_plan: "order ka andaaza", sales: "aaj ki bikri", khata: "udhaar khata", search_notes: "grahak ki baatein", brief: "poori dukaan", sell: "daam", credit: "udhaar khata", finished: "shelf", shelf_count: "shelf", new_delivery: "delivery", count_cash: "galla", call_supplier: "supplier", show_customers: "grahak", profit: "bill aur bikri", expiry: "likhi hui tareekh", customer_orders: "grahak ke order", day_report: "aaj ki entry", note_expiry: "shelf", how_to: "Munshi ki jaankari", automate: "poori dukaan", events: "tyohaar ka calendar", advice: "poori dukaan", money_ahead: "aage ka paisa", slow_stock: "shelf", claims: "claim" };
const TRIES = ["Gupta Agency ko phone karke order do", "Do Maggi aur ek Surf becha"];

/** A side panel. It lights up when the conversation is about it, and opens on a tap. */
function Side({ hot, title, onOpen, children }: { hot: boolean; title: string; onOpen: () => void; children: ReactNode }) {
  return <section className="side" data-hot={hot || undefined}><button type="button" className="side-head" onClick={onOpen}><h2>{title}</h2><span aria-hidden>↗</span></button>{children}</section>;
}

export default function Munshi() {
  const router = useRouter();
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const { list: feedback, code } = useFeedback();
  const inbox = useInbox();
  const model = useModel(book);
  const goods = catalogue(book);
  const { big } = usePrefs();
  const { lang, t, show } = useLang();
  const [now, setNow] = useState<Date | null>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const [room, setRoom] = useState<{ wish: Wish | null } | null>(null);
  const [draft, setDraft] = useState<CallDraft | null>(null);
  const [typed, setTyped] = useState("");
  const [eleven, setEleven] = useState<"no" | "ready" | "on">("no");
  useEffect(() => { void fetch("/api/live").then((r) => r.json()).then((x) => { if (x.ready) setEleven("ready"); }).catch(() => {}); }, []);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => { const first = setTimeout(() => setNow(new Date()), 0); const every = setInterval(() => setNow(new Date()), 60_000); return () => { clearTimeout(first); clearInterval(every); }; }, []);

  const shop: Shop = useMemo(() => ({ book, feedback, products: withPrices(book, goods), model, now: now ?? new Date(0), waiting: inbox.counts.length, orders: inbox.orders }), [book, goods, feedback, model, now, inbox.counts.length, inbox.orders]);
  const greeting = useMemo(() => (now ? brief(book, feedback, inbox.counts.length, goods, now) : null), [book, goods, feedback, inbox.counts.length, now]);
  const onOpen = useCallback((panel: Panel | "delivery" | "dashboard") => { if (panel === "delivery") router.push("/dukaan"); else if (panel === "dashboard") router.push("/dashboard"); else if (panel === "call") { setOpen(null); setRoom({ wish: null }); } else { setDraft(null); setOpen(panel === "suppliers" ? "dues" : panel); } }, [router]);
  const onContact = useCallback((wish: Wish | null) => { setOpen(null); setRoom({ wish }); }, []);
  const m = useMunshi({ shop, greeting, onOpen, onContact });

  const run = (id: JobId) => { setOpen(null); void m.runJob(JOBS[id](null)); };
  // "Do it" on the Aage page lands here and starts the job once the forecast is ready.
  const ready = !!now && (!!model || !!book.own);
  const startJob = useRef(run);
  useEffect(() => { startJob.current = run; });
  useEffect(() => {
    if (!ready) return;
    const asked = new URLSearchParams(location.search);
    if (asked.has("baat")) { history.replaceState(null, "", "/aaj"); const wait = setTimeout(() => setRoom({ wish: null }), 0); return () => clearTimeout(wait); }
    const id = asked.get("job");
    if (!id || !(JOB_IDS as readonly string[]).includes(id)) return;
    history.replaceState(null, "", "/aaj");
    const wait = setTimeout(() => startJob.current(id as JobId), 0);
    return () => clearTimeout(wait);
  }, [ready]);
  const going = !!m.live && !m.live.over;
  const at = m.live?.steps.findIndex((s) => s.state === "now" || s.state === "ask") ?? -1;
  const hot = m.talk?.reply.panel ?? null;
  const lit = m.talk?.reply.lit ?? null;
  const shelf = useMemo(() => stock(book, goods), [book, goods]);
  const bays: Bay[] = useMemo(() => shelf.map((s) => { const p = goods.find((x) => x.id === s.productId)!; return { id: p.id, label: p.name.replace(/\s+\d+\s?(kg|g|l|ml)$/i, ""), color: p.color, pieces: s.pieces, finished: !s.pieces }; }), [shelf, goods]);
  useWorld({ shot: open ? SHOTS[open] ?? "desk" : going && hot ? SHOTS[hot] ?? "desk" : lit ? "shelves" : "desk", free: "middle", stacks: NONE, hasBill: false, bays, lit });
  useEffect(() => { if (open) sheet.current?.focus(); }, [open]);
  useEffect(() => { const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); }; addEventListener("keydown", esc); return () => removeEventListener("keydown", esc); }, []);

  // On a laptop the space bar is the microphone, unless someone is typing or on a button.
  const { toggle } = m;
  useEffect(() => {
    const space = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || (e.target as HTMLElement).closest("input, textarea, select, button, a, summary, [role=button]")) return;
      e.preventDefault();
      void toggle();
    };
    addEventListener("keydown", space);
    return () => removeEventListener("keydown", space);
  }, [toggle]);

  const d = now ? today(book, dayOf(now)) : null;
  const khata = accounts(book);
  const soon = useMemo(() => outlook(shop).slice(0, 4), [shop]);
  const due = dues(book);
  const items = useMemo(() => plan(shop).reduce((n, o) => n + o.lines.length, 0), [shop]);
  const total = (list: { amount: number }[]) => list.reduce((n, x) => n + Math.round(x.amount * 100), 0) / 100;
  const line: Line | null = m.talk?.reply.say ?? greeting;
  const tiles: { id: Open | "delivery"; name: string; now: string }[] = [
    { id: "delivery", name: "Nayi delivery", now: t("Gino, bill milao, phir paise") },
    { id: "sales", name: "Bikri likho", now: d?.sales ? `${d.sales} ${t("bikri aaj")}` : t("Abhi khaali") },
    { id: "orders", name: "Order banao", now: model ? `${items} ${t("cheezein kam")}` : t(waitText(book)) },
    { id: "call", name: "Munshi phone kare", now: inbox.replies.length ? `${inbox.replies.length} ${t("jawab aaye")}` : t("Supplier aur grahak se baat") },
    { id: "customers", name: "Grahak ki awaaz", now: `${feedback.length} ${t("baatein")}` },
    { id: "helper", name: "Helper", now: inbox.counts.length ? `${inbox.counts.length} ${t("ginti ruki hai")}` : t("Apne phone se ginega") },
    { id: "cash", name: "Cash milao", now: book.cash?.[0] && now && dayOf(book.cash[0].at) === dayOf(now) ? t("Aaj ho gaya") : t("Dukaan band karte waqt") },
  ];
  const report = useMemo(() => dayReport(shop), [shop]);
  const risk = useMemo(() => (now ? atRisk(expiring(book, goods, model, now)).length : 0), [book, goods, model, now]);
  const waiting = inbox.orders.filter((o) => !book.closed?.includes(o.id)).length;
  const earned = now ? profit(book, [dayOf(now)]) : null;
  tiles.splice(3, 0, { id: "requests", name: "Grahak ke order", now: waiting ? `${waiting} ${t("order taiyar karne hain")}` : t("Abhi khaali") });
  tiles.splice(6, 0, { id: "profit", name: "Munafa", now: earned?.covered ? `${rs(earned.profit)} ${t("aaj")}` : t("Kis maal par kitna bachta hai") }, { id: "expiry", name: "Expiry", now: risk ? `${risk} ${t("cheez bach sakti hai")}` : t(book.expiry?.length ? "Sab theek" : "Tareekh nahi likhi") });
  tiles.push({ id: "report", name: "Aaj ka hisaab", now: t("Sunkar dukaan band karo") });
  const todo = useMemo(() => (now ? advise(shop).length : 0), [shop, now]);
  const send = () => { const q = typed.trim(); if (q) { setTyped(""); void m.hear(q); } };

  return (
    <main className="app munshi" data-big={big || undefined} data-open={open || (room ? "room" : undefined)} data-mode={m.mode} data-work={m.live ? (going ? "on" : "over") : undefined} lang={lang === "hinglish" ? "hi-Latn" : lang}>
      <Bar tab="/aaj" />
      <Beam target={open ? null : going || m.mode === "speaking" ? hot && `${hot}-${at}` : null} />
      <div className="left">
        <Side hot={hot === "sales" || hot === "cash"} title={t("Aaj ki bikri")} onOpen={() => setOpen("sales")}>
          <p className="fig-big" key={d?.total}>{rs(d?.total ?? 0)}</p>
          <dl className="three">{([["Cash", d?.cash], ["UPI", d?.upi], ["Udhaar", d?.khata]] as const).map(([name, v]) => <div key={name}><dt>{t(name)}</dt><dd>{rs(v ?? 0)}</dd></div>)}</dl>
        </Side>
        <Side hot={hot === "khata"} title={t("Grahakon se lena hai")} onOpen={() => setOpen("khata")}>
          <p className="fig-big" key={total(khata)}>{rs(total(khata))}</p>
          <ul className="mini">{khata.slice(0, 3).map((a) => <li key={a.customer}><span>{a.customer}</span><b>{rs(a.amount)}</b></li>)}</ul>
        </Side>
      </div>

      <div className="centre" dir={RTL.has(lang) ? "rtl" : undefined}>
        <Halo steps={m.live?.steps.map((s) => s.state) ?? null} mode={going && m.mode === "asleep" ? "thinking" : m.mode} level={m.level} onPress={() => void m.toggle()} label={t(m.on ? "Mic band karo" : "Munshi ko jagao")} />
        <p className="state" role="status">{m.message ? t(m.message) : m.passed && m.mode === "waiting" ? t("Suna, par mujhse nahi kaha") : going && at >= 0 ? `${at + 1} / ${m.live!.steps.length}: ${t(m.live!.steps[at].name)}` : t(SAYS[m.mode])}{!m.on && !m.message && <kbd>Space</kbd>}</p>
        {m.talk?.q && <p className="you" key={m.talk.q}>“{m.talk.q}”</p>}
        <p className="reply" aria-live="polite" key={line?.hi}>{show(line) || "\u00a0"}</p>
        {m.pending && <div className="acts"><button type="button" className="btn main" onClick={() => m.settle(true, t("Haan"))}>{t("Haan, likh do")}</button><button type="button" className="btn light" onClick={() => m.settle(false, t("Nahi"))}>{t("Nahi")}</button></div>}
        {m.talk && !m.pending && (m.talk.reply.trail.length > 0 || m.canUndo) && <p className="seen">{m.talk.reply.trail.length > 0 && <>{t("Dekha")}: {[...new Set(m.talk.reply.trail)].map((x) => t(LOOKED[x])).join(" → ")}</>}{m.talk.reply.sources.length > 0 && <span>{m.talk.reply.sources.slice(0, 3).map((s) => s.label).join(", ")}</span>}{m.canUndo && <button type="button" className="link" onClick={() => m.revert(t("Wapas lo"))}>{t("Wapas lo")}</button>}</p>}
        {m.live && <Work live={m.live} onStop={m.halt} onClose={m.clearLive} />}
        <form className="ask" onSubmit={(e) => { e.preventDefault(); send(); }}><input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={300} aria-label={t("Likhkar poochhiye")} placeholder={t("Likhkar poochhiye")} /><button className="btn light small" disabled={!typed.trim() || m.mode === "thinking"}>{t("Poochho")}</button></form>
        {!m.live && !m.pending && <JobRow onRun={run} waiting={todo} onCall={() => onContact(null)} />}
        {!m.live && !m.pending && <ul className="tries-row">{!m.talk && (book.own ? ["Munshi, aaj ki bikri kitni hui?"] : TRIES).map((q) => <li key={q}><button type="button" onClick={() => void m.hear(q, t(q))}>{t(q)}</button></li>)}<li><button type="button" onClick={() => setOpen("jobs")}>{t("Pichhle kaam")}</button></li><li><Link href="/shuru">{t(book.own ? "Saamaan jodo" : "Apni dukaan jodo")}</Link></li></ul>}
        {eleven === "ready" && !going && LIVE_LANGS[lang] && <button type="button" className="link" onClick={() => setEleven("on")}>{t("ElevenLabs se baat karo")}</button>}
        {eleven === "on" && LIVE_LANGS[lang] && <Live key={lang} m={m} shop={shop} onOver={() => setEleven("ready")} />}
        {m.on && <p className="mic-note">{t("Mic khula hai. Har vaakya likhne ke liye Sarvam AI ko jata hai. Hum awaaz save nahi karte.")}</p>}
      </div>

      <div className="right">
        <Side hot={hot === "stock" || hot === "orders"} title={t("Pehle kya khatam hoga")} onOpen={() => setOpen("stock")}>
          {!model && <p className="wait">{t(waitText(book))}</p>}
          <ul className="fuel">{soon.map((o) => <li key={o.productId} data-lit={lit === o.productId || undefined}><span>{o.item}</span><b>{!o.pieces ? t("Khatam") : o.days === 0 ? t("Aaj tak") : o.days === null ? "14+" : `~${o.days} ${t("din")}`}</b><i style={{ width: `${Math.min(100, ((o.days ?? 14) / 14) * 100)}%` }} /></li>)}{!soon.length && book.own && [...shelf].sort((a, b) => a.pieces - b.pieces).slice(0, 4).map((s) => <li key={s.productId}><span>{s.item}</span><b>{s.pieces || t("Khatam")}</b></li>)}</ul>
        </Side>
        <Side hot={hot === "dues" || hot === "suppliers"} title={t("Supplier ko dena")} onOpen={() => setOpen("dues")}>
          <p className="fig-big" key={total(due)}>{rs(total(due))}</p>
          <ul className="mini">{due.slice(0, 2).map((x) => { const n = x.next && now ? daysTo(x.next, now) : null; return <li key={x.supplier}><span>{x.supplier}</span><b>{n === null ? rs(x.amount) : n < 0 ? t("Tareekh nikal gayi") : n === 0 ? t("Aaj") : `${n} ${t("din mein")}`}</b></li>; })}</ul>
        </Side>
      </div>

      <nav className="tiles" aria-label={t("Dukaan ke kaam")}>{tiles.map((x) => <button type="button" key={x.id} aria-expanded={x.id === "delivery" ? undefined : open === x.id} data-hot={hot === x.id || undefined} onClick={() => (open === x.id ? setOpen(null) : x.id === "helper" ? setOpen("helper") : onOpen(x.id))}><b>{t(x.name)}</b><span>{x.now}</span></button>)}</nav>

      {room && <Room key={JSON.stringify(room.wish)} m={m} shop={shop} wish={room.wish} onClose={() => setRoom(null)} onNumber={() => { setRoom(null); setDraft(null); setOpen("call"); }} />}
      {open && <div className="sheet-over" ref={sheet} tabIndex={-1} role="region" aria-label={t(TITLES[open])} key={open}>
        <div className="sheet-top"><h2>{t(TITLES[open])}</h2><button type="button" className="btn quiet small" onClick={() => setOpen(null)}>{t("Band karo")}</button></div>
        {open === "sales" && <SalesPanel shop={shop} />}
        {open === "khata" && <KhataPanel shop={shop} />}
        {open === "stock" && <StockPanel shop={shop} />}
        {(open === "dues" || open === "suppliers") && <DuesPanel shop={shop} />}
        {open === "orders" && <OrdersPanel shop={shop} onCall={(supplier, message) => { setDraft({ supplier, message }); setOpen("call"); }} />}
        {open === "customers" && <CustomersPanel shop={shop} code={code} />}
        {open === "cash" && <CashPanel shop={shop} />}
        {open === "helper" && <HelperPanel inbox={inbox} />}
        {open === "profit" && <ProfitPanel shop={shop} />}
        {open === "expiry" && <ExpiryPanel shop={shop} />}
        {open === "requests" && <RequestsPanel shop={shop} code={code} />}
        {open === "report" && <ReportPanel shop={shop} onSay={() => m.speak(reportLine(report, (item) => { const p = goods.find((x) => x.name === item); return p ? hindiName(p) : item; }))} />}
        {open === "jobs" && <JobsPanel runs={book.runs ?? []} onRun={run} />}
        {open === "call" && <CallPanel shop={shop} draft={draft} onSay={m.rehearse} />}
      </div>}
    </main>
  );
}

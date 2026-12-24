"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Bar } from "@/components/app/Frame";
import { useHost } from "@/components/munshi/Host";
import { figures } from "@/lib/agent/said";
import type { Shop } from "@/lib/agent/tools";
import { useLang } from "@/lib/i18n/local";
import { catalogue, getBook, getServerBook, subscribe } from "@/lib/shop/book";
import { insight, insightLine, salesCsv, type Span } from "@/lib/shop/insights";
import { withPrices } from "@/lib/shop/profit";
import { Columns, type Series } from "./Chart";

const PAY: Series[] = [{ key: "cash", name: "Cash", colour: "#1a8a70" }, { key: "upi", name: "UPI", colour: "#d98200" }, { key: "khata", name: "Udhaar", colour: "#3a5fc8" }];
const ONE: Series[] = [{ key: "sales", name: "Bikri", colour: "#1a8a70" }];
const SPANS: [Span, string][] = [[7, "7 din"], [30, "30 din"], [90, "90 din"]];
const rs = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const clock = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

/** The shop's past in one place. Every figure is added up from written records, on this phone. */
export default function Board() {
  const book = useSyncExternalStore(subscribe, getBook, getServerBook);
  const { m, span, setSpan } = useHost();
  const [now] = useState(() => new Date());
  const { t, show } = useLang();
  const shop: Shop = useMemo(() => ({ book, feedback: [], products: withPrices(book, catalogue(book)), model: null, now, waiting: 0 }), [book, now]);
  const i = useMemo(() => insight(shop, span), [shop, span]);
  const line = useMemo(() => insightLine(i, shop), [i, shop]);
  const { setEar } = m;
  useEffect(() => setEar((text) => {
    const n = figures(text).find((x): x is Span => x === 7 || x === 30 || x === 90) ?? (/hafte|week|हफ्त|हफ़्त/i.test(text) ? 7 : /mahin|month|महीन/i.test(text) ? 30 : null);
    if (!n || !/dikha|din ka|day|show|batao|दिखा|दिन का|बताओ/i.test(text) || text.split(/\s+/).length > 7) return false;
    setSpan(n);
    m.reply(insightLine(insight(shop, n), shop), text);
    return true;
  }));
  const best = Math.max(1, ...i.items.map((x) => x.sales));
  const open = i.hours.filter((h) => h.sales).map((h) => h.hour);
  const hours = open.length ? i.hours.slice(Math.min(...open), Math.max(...open) + 1) : [];
  const save = () => {
    const url = URL.createObjectURL(new Blob([salesCsv(shop, i)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `maal-milao-${i.from}-${i.to}.csv` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main className="app board">
      <Bar tab="/dashboard" />
      <div className="board-in">
        <div className="board-top"><h1>{book.own?.name ?? t("Namoona dukaan")}</h1>
          <fieldset className="spans"><legend className="sr">{t("Kitne din?")}</legend>{SPANS.map(([n, name]) => <label key={n}><input type="radio" name="span" className="sr" checked={span === n} onChange={() => setSpan(n)} />{t(name)}</label>)}</fieldset>
          <button type="button" className="btn quiet small" disabled={!i.bills} onClick={save}>{t("Excel ke liye utaaro")}</button></div>
        {i.sample && <p className="fine">{t("Yeh namoona dukaan hai. Purani bikri aur bill banaye hue hain.")} <Link className="link" href="/shuru">{t("Apni dukaan jodo")}</Link></p>}

        <div className="told"><p aria-live="polite">{show(line)}</p><button type="button" className="btn main" onClick={() => (m.tour ? m.endTour() : void m.hear("Dashboard sunao", t("Dashboard sunao")))}>{t(m.tour ? "Ruko" : "Sunao")}</button></div>

        <dl className="kpis">
          <div className="lead" data-mark="caught"><dt>{t("Bill milane se pakda gaya farak")}</dt><dd>{rs(i.caught)}</dd><p>{i.checked} {t("bill mein se")} {i.caughtIn} {t("mein farak mila")}</p></div>
          <div data-mark="sales"><dt>{t("Bikri")}</dt><dd>{rs(i.sales)}</dd><p>{i.change === null ? `${i.bills} ${t("bikri likhi")}` : `${i.change > 0 ? "▲" : i.change < 0 ? "▼" : ""} ${Math.abs(i.change)}% ${t("pichhle utne hi dinon se")}`}</p></div>
          <div><dt>{t("Maal par munafa")}</dt><dd>{i.covered ? rs(i.profit) : "–"}</dd><p>{i.unknown.length ? `${t("Khareed bill nahi")}: ${i.unknown.slice(0, 3).join(", ")}${i.unknown.length > 3 ? ` +${i.unknown.length - 3}` : ""}` : t("Kiraya aur bijli alag")}</p></div>
          <div><dt>{t("Grahakon se lena hai")}</dt><dd>{rs(i.lend)}</dd><p>{t("abhi")}</p></div>
          <div><dt>{t("Supplier ko dena")}</dt><dd>{rs(i.owe)}</dd><p>{t("abhi")}</p></div>
        </dl>

        {!i.bills ? <p className="note">{t("In dinon ki koi bikri nahi likhi hai. Munshi se boliye: Do Maggi becha.")}</p> : <div className="charts">
          <section className="wide"><h2>{t(span === 90 ? "Har hafte ki bikri" : "Har din ki bikri")}</h2>
            <Columns title={t("Bikri")} series={PAY} columns={i.bars.map((b) => ({ label: day(b.from), full: b.from === b.to ? day(b.from) : `${day(b.from)} – ${day(b.to)}`, values: [b.cash, b.upi, b.khata] }))} />
            {i.since && i.since > i.from && <p className="fine">{t("Isse pehle ka hisaab nahi hai")}: {day(i.since)}</p>}</section>
          <section data-mark="items"><h2>{t("Kis maal se kitna aaya")}</h2>
            <table className="rows"><thead><tr><th>{t("Saamaan")}</th><th>{t("Bikri")}</th><th>{t("Munafa")}</th></tr></thead><tbody>{i.items.slice(0, 8).map((x) => <tr key={x.productId}><th scope="row">{x.item}<i style={{ width: `${(x.sales / best) * 100}%` }} /></th><td>{rs(x.sales)}</td><td>{x.profit === null ? "?" : rs(x.profit)}</td></tr>)}</tbody></table>
            {i.unknown.length > 0 && <p className="fine">{t("? matlab khareed bill nahi hai, isliye munafa nahi bataya.")}</p>}</section>
          <section data-mark="hours"><h2>{t("Kis waqt zyada bikta hai")}</h2><Columns title={t("Kis waqt zyada bikta hai")} series={ONE} columns={hours.map((h) => ({ label: clock(h.hour), full: `${clock(h.hour)} – ${clock((h.hour + 1) % 24)}`, values: [h.sales] }))} /></section>
        </div>}

        <div className="charts">
          <section><h2>{t("Supplier ka record")}</h2>{i.suppliers.length ? <table className="rows"><thead><tr><th>{t("Supplier")}</th><th>{t("Bill")}</th><th>{t("Maal kam")}</th><th>{t("Rate badha")}</th></tr></thead><tbody>{i.suppliers.map((s) => <tr key={s.supplier}><th scope="row">{s.supplier}</th><td>{s.deliveries}</td><td>{s.short ? `${s.short} (${rs(s.rupees)})` : "0"}</td><td>{s.rates.filter((r) => r.to > r.from).length}</td></tr>)}</tbody></table> : <p>{t("In dinon koi bill nahi mila.")}</p>}
            {i.suppliers.flatMap((s) => s.rates.filter((r) => r.to > r.from).slice(0, 3).map((r) => <p key={s.supplier + r.item + r.at} className="rise"><b>{r.item}</b> {rs(r.from)} → {rs(r.to)} <small>{s.supplier}</small></p>))}
            <p className="fine">{t("Sirf aapki bahi ka record. Kam maal galti se bhi aa sakta hai.")}</p></section>
          <section><h2>{t("Udhaar kitna purana hai")}</h2><table className="rows"><thead><tr><th>{t("Kab se")}</th><th>{t("Grahak")}</th><th>{t("Rupaye")}</th></tr></thead><tbody>{i.ages.map((a) => <tr key={a.name}><th scope="row">{t(a.name)}<i style={{ width: `${i.lend ? (a.amount / i.lend) * 100 : 0}%` }} /></th><td>{a.people}</td><td>{rs(a.amount)}</td></tr>)}</tbody></table></section>
        </div>
        <p className="fine">{t("Sab kuch aapke likhe hisaab se joda gaya hai. Koi andaaza nahi hai.")}</p>
      </div>
    </main>
  );
}
